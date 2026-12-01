# Pembe Ay 🌸

Pembe tonlu regl takip uygulaması (PWA) + günde 3 rastgele iltifat bildirimi.

**Yapı:** tek sayfa HTML + Firebase (Firestore, Anonim Giriş, Cloud Messaging) + GitHub Pages + GitHub Actions (bildirim zamanlayıcı).

## Nasıl çalışır?

- **regl gir** → buton "1. gün" olur, en koyu pembe kalır; altındaki 2.–8. gün butonları koyudan açığa doğru renklenir.
- Gün sayısı **tarihe göre otomatik** ilerler. En üstte "bugün N. gün" yazar, çevresinde yavaş dönen çerçeve vardır.
- **+ gün ekle** → regl uzarsa 9., 10., 11. gün butonları eklenir (en fazla 3).
- **regl bitti** → onay sorar, renkler eski haline döner, bildirimler durur.
- Regl günlerinde günde 3 bildirim: sabah (09–12), öğleden sonra (13–17), akşam (18–21:30) aralıklarında rastgele saatlerde. Aynı iltifat, 20'lik liste bitmeden tekrar etmez.

## Kurulum

### 1) Firebase

1. Firebase konsolunda bir proje aç (ya da mevcut birini kullan) ve bir **Web uygulaması** ekle → `firebaseConfig` değerlerini al.
2. **Authentication → Sign-in method → Anonymous** → etkinleştir.
3. **Firestore Database** oluştur (production modu). **Rules** sekmesine `firestore.rules` içeriğini yapıştır → Publish.
4. **Project settings → Cloud Messaging → Web Push certificates → Generate key pair** → çıkan **VAPID anahtarını** kopyala.
5. **Project settings → Service accounts → Generate new private key** → inen JSON dosyasını sakla (repoya KOYMA).

### 2) Ayarları yaz

`index.html` içindeki `FIREBASE_CONFIG` ve `VAPID_KEY` alanlarını doldur.
`firebase-messaging-sw.js` içindeki `FIREBASE_CONFIG`'i **aynı değerlerle** doldur.

### 3) GitHub

1. Yeni bir repo aç, bu klasörün içeriğini yükle.
2. **Settings → Pages** → Branch: `main` / root → siteyi yayınla.
3. **Settings → Secrets and variables → Actions → New repository secret**
   - Ad: `FIREBASE_SERVICE_ACCOUNT`
   - Değer: 1. adımda indirdiğin JSON dosyasının **tüm içeriği**
4. **Actions** sekmesinde workflow'ları etkinleştir.

### 4) Eşinin iPhone'u

1. Safari'de Pages adresini aç → **Paylaş → Ana Ekrana Ekle**.
2. Ana ekrandaki **Pembe Ay** simgesinden aç (iOS bildirimleri sadece böyle çalışır, iOS 16.4+).
3. Alttaki **bildirimleri aç 🔔** butonuna bas → izin ver.

### 5) Test

Repo → **Actions → iltifat-bildirimi → Run workflow** → "Hemen bir test bildirimi gönder" kutusunu işaretle → çalıştır. Birkaç saniye içinde telefona bir iltifat düşmeli.

## Özelleştirme

| Ne | Nerede |
|---|---|
| İltifat metinleri | `scheduler/iltifatlar.json` |
| Bildirim başlığı | `scheduler/send.js` → `TITLE` |
| Saat aralıkları | `scheduler/send.js` → `WINDOWS` (+ workflow'daki cron) |
| Gün butonu sayısı / ek gün sınırı | `index.html` → `DAY_BUTTONS`, `MAX_EXTRA` |
| Uygulama adı | `index.html` (`<title>`, `apple-mobile-web-app-title`), `manifest.webmanifest` |
| Renkler | `index.html` → `FILLS`, `BORDERS`, `TEXTS` |

## Bilmen gerekenler

- GitHub, **60 gün hiç commit olmayan public repoda zamanlanmış workflow'ları durdurur**. Bildirimler kesilirse Actions sekmesinden yeniden etkinleştir (ya da repoyu private yap).
- Zamanlayıcı her 15 dakikada bir çalışır; bildirim saatleri birkaç dakika kayabilir.
- "regl bitti"ye basılmazsa bildirimler 14. günde kendiliğinden durur.
- Mantık testi: `cd scheduler && npm install && npm test`
