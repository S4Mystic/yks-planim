# Lyrica · YKS 2027 Çalışma Koçu — Kurulum & Yayın

Lyrica, tek bir HTML klasörüdür. `_eski/` dışındaki tüm dosyaları GitHub (veya istediğiniz statik barındırma) üzerine taşıyıp **GitHub Pages** ile yayınlayabilirsiniz. Sunucu tarafı kod yoktur.

## Dosya dizini (teslim edilen)

```
index.html        Uygulama kabugu
styles.css        Tasarim sistemi, temalar, duvar, responsive
core.js           Durum, tarih, gorev, foto (IndexedDB), toasts
app.js            Bolumler, kronometre, mobil menu, arama
study.js          Deneme analizi, konu takibi, notlar, hedef
settings.js       Ayar merkezi, Eksi AI, veri/hesap
firebase-init.js  Firebase SDK (compat v10.12.2) baslatma
auth-sync.js      Kimlik dogrulama, bulut senkronizasyonu
ai.js             Ecoli AI (Gemini / proxy, sohbet, ses, foto)
pwa.js            Service Worker kaydi, guncelleme, kurulum, durum
sw.js             Surumlu onbellek (lyrica-shell-v4.0.0, lyrica-runtime-v4.0.0)
manifest.json     PWA manifest ve kısayollar
firestore.rules   Guvenlik kurallari
proxy-example.js  OpenAI-uyumlu proxy ornek sunucu
icon-*.png / svg  PWA ikonlari
```

## 1) Firebase projesi (tek seferlik)

Firebase config zaten `firebase-init.js` içindedir (`lyrica-app-bytensh`). Projenizde şunları etkinleştirin:

1. **Firebase Authentication**: E-posta/Şifre, Kullanıcı adı (e-posta eşlemesi), Google, Şifre sıfırlama, E-posta doğrulama.
2. **Firestore Database**: Aşağıdaki `firestore.rules` içeriğini Firebase konsolundan **Firestore > Kurallar** yapıştırabilir ve yayınlayabilirsiniz.
3. Uygulamanın **web** kaydı zaten var; `apiKey`, `authDomain`, `projectId` vb. `firebase-init.js` içinde.

### Firestore kuralları (`firestore.rules`)

Kullanıcılar sadece kendi `users/{uid}/veri/*` belgelerine erişebilir. Misafir (local) kullanıcılar Firestore'a yazamaz (yalnızca cihazda kalır).

```rules
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/veri/{section=**} {
      allow read, write: if request.auth != null
                       && request.auth.uid == uid
                       && request.resource.data.size <= 5 * 1024 * 1024;
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

## 2) Yapay zeka (Ecoli AI) — API anahtarı

API anahtarı **hiçbir zaman kod içinde yazılmaz** ve kullanıcı cihazında saklanır.

- **Ayarlar → Ecoli AI** sekmesinden **Gemini API anahtarı** girin.
- Anahtar `localStorage` (`lyrica_ai_gemini_key`) içinde cihazınızda kalır; buluta **yazılmaz**.
- **Proxy** kullanmak isterseniz: sağlayıcıyı "Proxy" yapıp proxy adresini girin. Proxy HTTPS olmalı (localhost geliştirme hariç). Örnek sunucu: `proxy-example.js`.
- Gemini API kullanımı ücretlendirilebilir (kullanım bazlı). Maliyet kontrolü sizdedir; anahtarı paylaşmayın.
- İnternet araması (grounding) Gemini tarafında modelin mevcut olduğu durumda çalışır; ayarlardan açıp kapatabilirsiniz.

## 3) GitHub Pages yayın

1. Tüm dosyaları (`.html`, `.js`, `.css`, `.json`, `.png`, `.svg`) bir GitHub deposunun köküne yükleyin.
2. `_eski/` klasörünü **yüklemeyin** (yedeğe ayrılmıştır).
3. `ID's.txt` varsa **silin** (sızmış anahtar içerir; repoda olmasın).
4. Depo Ayarları > **Pages** > Build source: `Deploy from a branch` > `main` / `/ (root)` > Kaydet.
5. Uygulama `https://<kullanıcı>.github.io/<depo>/` adresinden açılır.

## 4) Önbellek (cache) ve sürüm güncelleme

Uygulama bir Service Worker kullanır. İlk yüklemeden sonra dosyalar tarayıcıda kalır; güncellemeler kullanıcı onayıyla uygulanır.

- **Surum:** `sw.js` ve dosyalardaki `?v=4.0.0` parametresi.
- **Güncelleme yapmak isterseniz:** `sw.js` içindeki `VERSION` ve dosyaların `?v=` sürümünü artırın (ör. `v=4.0.1`). Kullanıcılara "Yeni sürüm hazır" banner'ı çıkar, "Yenile" dediğinde yeni sürüm etkinleştirilir (`SKIP_WAITING`).
- **Önbelleği sıfırlamak (geliştirme/test için):** Uygulamayı açtıktan sonra Console'da:
  ```js
  (await navigator.serviceWorker.getRegistrations()).forEach(r => r.unregister());
  (await caches.keys()).forEach(k => caches.delete(k));
  location.reload();
  ```
- SW, Firebase ve Gemini/proxy API isteklerini **önbelleğe almaz** (her zaman ağdan).

## 5) Telefon/Tablet/Masaüstü davranışı

- **Masaüstü / Tablet:** Sol kenar çubuğu (sidebar) tüm bölümleri gösterir.
- **Telefon:** Sol üstteki **3 çizgi (hamburger)** butonu tüm bölümleri açar. Alt menü büyük ekranlarda gizlidir.
- PWA olarak ana ekrana eklenebilir (iOS ve Android kurulum rehberi uygulama içinde).

## 6) Senkronizasyon

- İşlemler önce yerel cihaza yazılır, arkaplanda buluta eşitlenir (sessiz, kullanıcıyı rahatsız etmez).
- İnternet yoksa işlemler kuyruğa alınır; bağlantı gelince otomatik gönderilir.
- Çöp kutusu 30 gün, geri alma (undo) destekler.

## 7) Kısıtlamalar / bilinmesi gerekenler

- **AI maliyeti:** Gemini API anahtarınız üzerinden ücretlendirme yapılabilir; anahtarı cihazdışına çıkarmayın.
- **İnternet araması:** Sadece bir Gemini anahtarı tanımlıysa ve model destekliyorsa çalışır; proxy üzerinden de kullanılabilir.
- **Fotoğraflar:** Tam boyutlu fotoğraflar cihazdaki IndexedDB'de kalır; buluta sadece sıkıştırılmış küçük önizleme eşlenir.
- **Misafir modu:** Veriler yalnızca o cihazda; bulut senkronizasyonu için hesap oluşturmalı/giriş yapmalıdır.
- **YKS tarihi:** Kod içinde sabitlenmiştir: **19 Haziran 2027 TYT, 20 Haziran 2027 AYT**. Yeni kullanıcılar otomatik olarak bunu alır.
- Bu uygulama eğitim koçudur; tıbbi teşhis veya profesyonel sağlık tavsiyesi değildir.
