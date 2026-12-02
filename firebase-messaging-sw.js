/* Service worker: bildirim gösterme + çevrimdışı önbellek.
   Firebase SDK'sına ihtiyaç duymaz: gelen push'u doğrudan kendisi gösterir,
   bu yüzden bu dosyada ayar yapmak gerekmez. */

/* ---- push bildirimi ---- */
self.addEventListener('push', (event) => {
  let p = {};
  try { p = event.data ? event.data.json() : {}; } catch (e) {
    try { p = { body: event.data.text() }; } catch (e2) { p = {}; }
  }
  // FCM veri mesajı: { data: { title, body, tag }, ... }
  const d = p.data || p.notification || p || {};
  const title = d.title || '🌸 sana bir not var';
  const opts = {
    body: d.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/favicon-32.png'
  };
  if (d.tag) opts.tag = d.tag;
  // iOS her push için bildirim gösterilmesini şart koşar
  event.waitUntil(self.registration.showNotification(title, opts));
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

/* ---- önbellek ---- */
const CACHE = 'pembe-ay-v2';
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
