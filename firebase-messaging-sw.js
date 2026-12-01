/* Service worker: çevrimdışı önbellek + Firebase arka plan bildirimleri */
try {
  importScripts(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js',
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js'
  );
} catch (e) { /* çevrimdışıysa SDK yüklenmez, önbellek yine çalışır */ }

// index.html içindeki FIREBASE_CONFIG ile AYNI olmalı
const FIREBASE_CONFIG = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

try {
  if (self.firebase && !FIREBASE_CONFIG.apiKey.startsWith('YOUR_')) {
    firebase.initializeApp(FIREBASE_CONFIG);
    const messaging = firebase.messaging();
    // Sunucu sadece "data" gönderir; bildirimi burada biz gösteririz (iOS bunu şart koşar)
    messaging.onBackgroundMessage((payload) => {
      const d = (payload && payload.data) || {};
      return self.registration.showNotification(d.title || '🌸', {
        body: d.body || '',
        icon: 'icons/icon-192.png',
        tag: d.tag || undefined
      });
    });
  }
} catch (e) { /* ayar yapılmadıysa sessiz geç */ }

/* ---- önbellek ---- */
const CACHE = 'minnos-v1';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'icons/cat.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/apple-touch-icon.png', 'icons/favicon-32.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('index.html')))
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) { if ('focus' in c) return c.focus(); }
      return self.clients.openWindow('./');
    })
  );
});
