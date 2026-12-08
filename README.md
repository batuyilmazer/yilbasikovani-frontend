# İTÜ Tree Frontend

İTÜ (İstanbul Teknik Üniversitesi) öğrencileri için geliştirilmiş eşleştirme uygulamasının web arayüzü.

Bu proje, **İTÜ Tree Backend** servisine bağlanan, kullanıcıların kayıt olmasını, giriş yapmasını ve eşleşme sürecini takip etmesini sağlayan tek sayfa uygulamadır (SPA).

---

## 📋 İçindekiler

- [Teknolojiler](#-teknolojiler)
- [Kurulum](#-kurulum)
- [Proje Yapısı](#-proje-yapısı)
- [Yapılandırma](#-yapılandırma)
- [NPM Script'leri](#-npm-scriptleri)
- [Docker ile Çalıştırma](#-docker-ile-çalıştırma)
- [Backend ile Entegrasyon](#-backend-ile-entegrasyon)

---

## 🎯 Uygulama Çalışma Mantığı

İTÜ Tree, İTÜ öğrencilerini birbirleriyle eşleştiren ve hediye alışverişi yapılmasını sağlayan bir platformdur. Uygulama belirli fazlardan oluşur ve her fazda farklı işlevler aktif olur.

### 📊 Uygulama Fazları

Uygulama 5 farklı fazda çalışır:

```
┌─────────────────────┐
│  REGISTRATION_OPEN  │  ← Kayıtlar açık, kullanıcılar hesap oluşturabiliyor
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│ REGISTRATION_CLOSED │  ← Kayıtlar kapandı, eşleştirme bekleniyor
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│    MATCHED_PHASE    │  ← Eşleştirmeler yapıldı, keşif soruları cevaplanıyor
└──────────┬──────────┘
           │
           ▼
┌─────────────────────────────┐
│ DELIVERY_AND_CHAT_PHASE     │  ← Chat açık, hediye teslimatı yapılıyor
└──────────┬──────────────────┘
           │
           ▼
┌─────────────────────┐
│        OVER         │  ← Etkinlik sona erdi
└─────────────────────┘
```

### 🔄 Kullanıcı Akışı

#### 1. Kayıt Aşaması (REGISTRATION_OPEN)

Kayıt süreci 4 adımdan oluşur:

```
1. Credentials (E-posta & Şifre)
   ├── E-posta (@itu.edu.tr zorunlu)
   ├── Şifre (min 8 karakter)
   └── Eğer hesap varsa → Otomatik giriş yapılır

2. Personal Info (Kişisel Bilgiler)
   ├── İsim / Soyisim
   ├── Cinsiyet seçimi
   └── Bölüm seçimi

3. Multi-Select (Hobiler)
   ├── 50 farklı hobi seçeneği
   └── Tam olarak 5 hobi seçilmeli

4. Single-Choice Questions (10 Soru)
   ├── Her soru 4 seçenekli
   └── Her soru için 1 seçenek seçilmeli
```

**Kayıt anketi (2026, backend #12):**

Eski 15 karakterlik `matchSignature` kalktı; backend artık onu ne kabul ediyor ne döndürüyor. Kayıt gövdesi:

- `interests`: 3–7 farklı hobi key'i (`registrationQuestions.ts`, 80 hobi)
- `answers`: soru 2–11'in 1 tabanlı seçenek numaraları (10 sayı)
- `giftAvoidance`: isteğe bağlı, en fazla 300 karakter; yalnızca hediye alacak eşe gösterilir

Ayrıntı: [docs/backend/kayit-sorulari-sozlesmesi.md](docs/backend/kayit-sorulari-sozlesmesi.md).

#### 2. Eşleştirme Algoritması

Kayıtlar kapandığında admin tarafından eşleştirme scripti çalıştırılır:

```
Tüm Katılımcılar
       │
       ▼
┌──────────────────────────────────────┐
│  Her ikili için benzemezlik skoru    │
│  hesapla (Dissimilarity Score)       │
└──────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│  Skorları küçükten büyüğe sırala     │
│  (En farklı olanlar en yüksek skor)  │
└──────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│  Greedy matching: En düşük skorlu    │
│  çiftleri eşleştir (benzer olanlar)  │
└──────────────────────────────────────┘
       │
       ▼
   Eşleşmeler DB'ye kaydedilir
```

**Skor Hesaplama:**

```typescript
// Ağırlıklar: İlk 3 soru daha önemli (3 puan), diğerleri 1 puan
WEIGHTS = [3, 3, 3, 1, 1, 1, 1, 1, 1, 1, 1];

// İki signature karşılaştırılır
// Farklı karakterler için ağırlık eklenir
// Düşük skor = Daha benzer tercihler
```

#### 3. Keşif Soruları (MATCHED_PHASE & DELIVERY_AND_CHAT_PHASE)

Eşleştikten sonra kullanıcılar keşif sorularını cevaplayabilir:

```
┌─────────────────────────────────────────────────────┐
│  Keşif Soruları (Discovery Questions)               │
├─────────────────────────────────────────────────────┤
│  • Kampüste en sevdiğin yer neresi?                 │
│  • En çok dinlediğin şarkı/dizi ne?                 │
│  • Hediye olarak ne almak istersin?                 │
│  • Hayatının mottosu nedir?                         │
│  • Asla almak istemediğin hediye?                   │
└─────────────────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────┐
│  Karşılıklı Görünürlük Kuralı:                      │
│  Bir soruyu sen de cevapladıysan, eşinin            │
│  cevabını görebilirsin. Aksi halde gizli.           │
└─────────────────────────────────────────────────────┘
```

#### 4. Chat Sistemi (DELIVERY_AND_CHAT_PHASE)

```
┌─────────────────────────────────────────────────────┐
│                  WebSocket Bağlantısı               │
│                                                     │
│   Kullanıcı A ◄──────► Socket.IO ◄──────► Kullanıcı B  │
│                          │                          │
│                          ▼                          │
│                    Match Room                       │
│               (match.id bazında)                    │
└─────────────────────────────────────────────────────┘

Bağlantı Akışı:
1. Client accessToken ile bağlanır
2. Token doğrulanır
3. Kullanıcının eşi (match) bulunur
4. match.id ile room'a katılır
5. Real-time mesajlaşma başlar
```

### 🔐 Kimlik Doğrulama Akışı

```
┌─────────────────────────────────────────────────────────────┐
│                    JWT Authentication Flow                   │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Login/Register                                             │
│       │                                                     │
│       ▼                                                     │
│  ┌─────────────┐     ┌──────────────────┐                   │
│  │ Access Token │     │  Refresh Token   │                   │
│  │ (Memory)     │     │ (HTTP-only Cookie)│                   │
│  │ Kısa ömürlü  │     │  Uzun ömürlü     │                   │
│  └──────┬──────┘     └────────┬─────────┘                   │
│         │                     │                             │
│         ▼                     │                             │
│  API İstekleri                │                             │
│  Authorization: Bearer xxx    │                             │
│         │                     │                             │
│         ▼                     │                             │
│  ┌──────────────┐             │                             │
│  │ 401 Hatası?  │─────────────┘                             │
│  └──────┬───────┘                                           │
│         │ Evet                                              │
│         ▼                                                   │
│  /auth/refresh → Yeni Access Token                          │
│         │                                                   │
│         ▼                                                   │
│  Başarısız? → Logout & Login'e yönlendir                    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

**Önemli Not:** Access token'lar güvenlik için bellekte (memory) saklanır, localStorage'da değil. Sayfa yenilendiğinde refresh token (HTTP-only cookie) kullanılarak yeni access token alınır.

**Backend hata kodları (frontend'de karşılananlar):**

| Kod                   | Status | Kullanıcıya gösterilen mesaj          |
| --------------------- | ------ | ------------------------------------- |
| `INVALID_CREDENTIALS` | 401    | E-posta veya şifre hatalı             |
| `EMAIL_IN_USE`        | 409    | Bu e-posta zaten kullanılıyor         |
| `VALIDATION_ERROR`    | 400    | Zod'dan gelen alan bazlı mesajlar     |
| `FORBIDDEN`           | 403    | Kayıtlar şu anda kapalı               |
| `UNAUTHORIZED`        | 401    | Oturum süreniz doldu / token geçersiz |

### 📧 E-posta Doğrulama

Kullanıcılar kayıt olduktan sonra e-posta adreslerini doğrulamalıdır:

```
1. Kayıt sonrası doğrulama e-postası gönderilir
2. Kullanıcı e-postadaki linke tıklar
3. /auth/verify-email?token=xxx sayfasına yönlendirilir
4. Token doğrulanır ve e-posta onaylanır
5. Kullanıcı tüm özellikleri kullanabilir
```

Ana sayfada e-posta doğrulanmamış kullanıcılar için uyarı banner'ı gösterilir ve doğrulama e-postası tekrar gönderilebilir.

### 📱 Frontend State Yönetimi

```
┌─────────────────────────────────────────────────────────────┐
│                      AuthContext                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  State:                                                     │
│  ├── user: User | null                                      │
│  ├── isAuthenticated: boolean                               │
│  └── isLoading: boolean                                     │
│                                                             │
│  Actions:                                                   │
│  ├── login(email, password)                                 │
│  ├── register(formData)                                     │
│  ├── logout()                                               │
│  └── refreshUser()                                          │
│                                                             │
│  Lifecycle:                                                 │
│  1. Mount → Token var mı kontrol et                         │
│  2. Yoksa → Refresh dene                                    │
│  3. Başarılı → /me endpoint'inden user bilgisi al           │
│  4. Başarısız → Çıkış yaptır                                │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 🗄️ Veri Modeli (Backend)

```
┌─────────────┐       ┌─────────────────┐       ┌─────────────┐
│    User     │       │   Participant   │       │    Match    │
├─────────────┤       ├─────────────────┤       ├─────────────┤
│ id          │◄──────│ userId (PK/FK)  │──────►│ id          │
│ email       │       │ firstName       │       │ participantA│
│ passwordHash│       │ lastName        │       │ participantB│
│ emailVerified│      │ department      │       └──────┬──────┘
└─────────────┘       │ matchSignature  │              │
                      └────────┬────────┘              │
                               │                       │
                               ▼                       ▼
                      ┌────────────────┐      ┌───────────────┐
                      │ QuestionAnswer │      │  ChatMessage  │
                      ├────────────────┤      ├───────────────┤
                      │ participantId  │      │ matchId       │
                      │ questionId     │      │ senderId      │
                      │ answerText     │      │ content       │
                      └────────────────┘      └───────────────┘
```

### ⚙️ Faz Kısıtlamaları

| Özellik        | REGISTRATION_OPEN | REGISTRATION_CLOSED | MATCHED_PHASE | DELIVERY_AND_CHAT |
| -------------- | :---------------: | :-----------------: | :-----------: | :---------------: |
| Kayıt          |        ✅         |         ❌          |      ❌       |        ❌         |
| Giriş          |        ✅         |         ✅          |      ✅       |        ✅         |
| Eşleşme Görme  |        ❌         |         ❌          |      ✅       |        ✅         |
| Keşif Soruları |        ❌         |         ❌          |      ✅       |        ✅         |
| Chat           |        ❌         |         ❌          |      ❌       |        ✅         |

### 📊 Durum ve Geri Sayım Sistemi

Ana sayfada kullanıcılar:

- Mevcut uygulama fazını görebilir
- Sonraki faz için geri sayım görebilir (gün, saat, dakika, saniye)
- Faz geçişlerini takip edebilir

---

## 📲 PWA

Uygulama `vite-plugin-pwa` (Workbox) ile kurulabilir bir PWA'dır. Yapılandırma `vite.config.ts` içinde.

- **Precache:** Uygulama kabuğu (hash'li JS/CSS, `index.html`, font). Görseller ilk görüntülemede cache'lenir.
- **Runtime cache:** Görseller → CacheFirst · `GET /status` → StaleWhileRevalidate · `GET /match`, `/questions*`, `/chat/messages` → NetworkFirst (4 sn). Auth endpoint'leri, `/me` ve tüm POST istekleri cache'lenmez.
- **Kişisel cache** (`api-personal-v1`) login, register, logout, hesap silme ve oturum sonlandığında temizlenir (`src/pwa/clearPersonalCache.ts`).
- **Güncelleme:** `registerType: 'prompt'`. Yeni sürüm hazır olduğunda "Yenile" bildirimi çıkar, açık sekmeler saatte bir güncelleme kontrolü yapar.
- **nginx:** `sw.js` ve `manifest.webmanifest` her zaman `no-cache` ile sunulur.
- Service worker sadece production build'de çalışır (`npm run build && npm run preview`).

## 🛠 Teknolojiler

| Kategori       | Teknoloji                   | Versiyon |
| -------------- | --------------------------- | -------- |
| Build Tool     | [Vite](https://vitejs.dev/) | 7.2.4    |
| Framework      | [React](https://react.dev/) | 19.2.0   |
| Dil            | TypeScript                  | 5.9.x    |
| Routing        | React Router DOM            | 7.9.6    |
| Stil           | Tailwind CSS                | 3.4.x    |
| Markdown       | react-markdown              | 10.1.0   |
| Optimizasyon   | React Compiler              | 1.0.0    |
| Linting        | ESLint                      | 9.x      |
| Paket Yönetimi | npm                         | -        |
| Konteyner      | Docker                      | -        |
| Web Server     | Nginx                       | -        |

---

## 📦 Kurulum

### Gereksinimler

- Node.js v20 veya üzeri
- npm
- (Opsiyonel) Docker & Docker Compose

### Adımlar

1. **Projeyi klonlayın**

   ```bash
   git clone git@github.com:batuyilmazer/yilbasikovani-frontend.git
   cd yilbasikovani-frontend
   ```

2. **Bağımlılıkları yükleyin**

   ```bash
   npm install
   ```

3. **Environment değişkenlerini ayarlayın** (opsiyonel)

   ```bash
   # .env dosyası oluşturun
   VITE_API_BASE_URL=/api
   ```

4. **Geliştirme sunucusunu başlatın**

   ```bash
   npm run dev
   ```

   Uygulama varsayılan olarak `http://localhost:5173` adresinde çalışır.

5. **Backend olmadan çalıştırma (mock)**

   ```bash
   npm run dev:mock
   ```

   API ve chat socket'i tarayıcıda MSW ile taklit edilir (`src/mocks/`); sadece dev'de yüklenir, production build'e girmez.
   - Giriş: hazır hesap `test@itu.edu.tr` (şifre fark etmez) ya da kayıt formuyla açtığın hesaplar (localStorage'da saklanır). Var olan bir e-postayla kayıt `EMAIL_IN_USE` döner.
   - "Doğrulama Epostası Gönder"e basınca 1 sn sonra doğrulama linki açılmış gibi `/auth/verify-email` sayfasına gidilir ve hesap doğrulanır.
   - Faz: sol alttaki seçici ya da `?mockPhase=MATCHED_PHASE`. Faz, oturum ve hesaplar localStorage'da kalır, diğer veriler yenilemede sıfırlanır.
   - Chat'e yazılan her mesaja eşleşilen kişi otomatik cevap verir; sorduğun keşif sorusu birkaç saniye sonra cevaplanır.

---

## 📁 Proje Yapısı

```
src/
├── api/                    # API iletişim katmanı
│   ├── apiFetch.ts         # HTTP client wrapper (token yönetimi, retry logic)
│   ├── auth.ts             # Auth API fonksiyonları (login, register, logout, email verification)
│   ├── config.ts           # API yapılandırması ve sabitler
│   ├── match.ts            # Eşleşme API'leri (getMatchInfo)
│   ├── questions.ts        # Keşif soruları API'leri (getQuestions, answerQuestion, vb.)
│   ├── status.ts           # Uygulama durumu ve faz bilgisi API'leri
│   └── types.ts            # TypeScript tip tanımları (User, Department, AppState, Match, Question, vb.)
│
├── components/             # Paylaşılan bileşenler
│   ├── Countdown.tsx       # Geri sayım bileşeni (faz geçişleri için)
│   ├── ProtectedRoute.tsx  # Auth gerektiren route wrapper'ı
│   ├── ScrollToTop.tsx     # Sayfa geçişlerinde scroll sıfırlama
│   └── ui/                 # Özel UI bileşenleri
│       ├── FramedButton/   # Çerçeveli buton bileşeni
│       ├── FramedCheckbox/ # Çerçeveli checkbox bileşeni
│       ├── FramedInput/    # Çerçeveli input bileşeni
│       ├── FramedOption/   # Çerçeveli seçenek bileşeni
│       ├── FramedSelect/   # Çerçeveli select bileşeni
│       └── Modal/          # Yeniden kullanılabilir modal bileşeni
│
├── contents/               # Markdown içerik dosyaları
│   ├── kvkk.md             # KVKK metni
│   ├── showcase_What.md    # "Nedir?" bölümü içeriği (Home ve Landing sayfalarında kullanılır)
│   ├── showcase_How.md     # "Nasıl Çalışır?" bölümü içeriği (Home ve Landing sayfalarında kullanılır)
│   └── showcase_Extras.md  # "Öne Çıkan Özellikler" içeriği (Home ve Landing sayfalarında kullanılır)
│
├── contexts/               # React Context'ler
│   └── AuthContext.tsx     # Merkezi auth state yönetimi (login, register, logout, deleteAccount)
│
├── pages/                  # Sayfa bileşenleri
│   ├── Home.tsx            # Ana sayfa (korumalı, faz durumu, geri sayım, email doğrulama banner, showcase, scroll indicator, footer)
│   ├── Landing.tsx         # Landing sayfası (public, showcase içeriği, scroll indicator)
│   ├── Profile.tsx         # Profil sayfası (korumalı, hesap silme özelliği)
│   ├── MatchProfile.tsx    # Eşleşme profili sayfası (partner bilgisi, uyumluluk yüzdesi)
│   ├── DiscoveryQuestions.tsx  # Keşif soruları sayfası (soru-cevap etkileşimi)
│   └── auth/               # Auth sayfaları
│       ├── Login.tsx       # Giriş formu
│       ├── Register.tsx    # Kayıt formu (4 adımlı)
│       ├── VerifyEmail.tsx # E-posta doğrulama sayfası
│       └── steps/          # Kayıt formu adımları
│           ├── CredentialsStep.tsx    # E-posta & şifre
│           ├── PersonalInfoStep.tsx   # Kişisel bilgiler
│           ├── MultiSelectStep.tsx    # Hobi seçimi (5/50)
│           └── QuestionStep.tsx       # Tek seçim soruları
│
├── App.tsx                 # Ana uygulama ve routing
├── App.css                 # Global stiller
├── main.tsx                # Uygulama entry point
└── index.css               # Tailwind imports
```

---

## ⚙️ Yapılandırma

### Environment Değişkenleri

| Değişken            | Varsayılan | Açıklama                                                                                                                                                              |
| ------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | `/api`     | Backend API base URL                                                                                                                                                  |
| `VITE_ADMIN_EMAILS` | (boş)      | Ana sayfada admin paneli butonunu görecek hesaplar, virgülle ayrılmış. Build'e gömülür, yani JS dosyasında herkes görebilir. Panele giriş ayrıca admin şifresi ister. |

### Vite Proxy Yapılandırması

Development modunda `/api` istekleri otomatik olarak backend'e proxy'lenir:

```typescript
// vite.config.ts
proxy: {
  '/api': {
    target: 'http://localhost:3000',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api/, ''),
  },
}
```

---

## 📜 NPM Script'leri

| Script                     | Açıklama                                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`              | Development sunucusunu başlatır (HMR aktif)                                                                                     |
| `npm run dev:mock`         | Backend olmadan, MSW mock API ile başlatır                                                                                      |
| `npm run build`            | Production build oluşturur                                                                                                      |
| `npm run preview`          | Production build'i önizler                                                                                                      |
| `npm run assets`           | `design/` altındaki orijinal görsel/fontlardan `public/` için WebP/WOFF2 ve PWA maskable ikonunu üretir (çıktılar commit'lenir) |
| `npm run lint`             | ESLint ile kod kalitesi kontrolü (type-aware + jsx-a11y)                                                                        |
| `npm test`                 | Vitest unit testlerini bir kez çalıştırır                                                                                       |
| `npm run test:watch`       | Vitest'i izleme modunda çalıştırır                                                                                              |
| `npm run test:coverage`    | Testleri coverage raporu ile çalıştırır (`coverage/`)                                                                           |
| `npm run clean`            | Build çıktılarını temizler                                                                                                      |
| `npm run clean:all`        | Tüm bağımlılıkları ve build çıktılarını temizler                                                                                |
| `npm run clean:docker`     | Docker container ve image'ları temizler                                                                                         |
| `npm run clean:docker:all` | Docker volume'lar dahil tüm Docker kaynaklarını temizler                                                                        |
| `npm run clean:full`       | Build ve Docker temizliği birlikte                                                                                              |

---

## 🐳 Docker ile Çalıştırma

### Docker Compose

```bash
docker-compose up -d
```

Bu komut frontend'i `http://127.0.0.1:4008` adresinde çalıştırır.

**Not:** Production build Nginx ile serve edilir.

### Manuel Docker Build

```bash
docker build --build-arg VITE_API_BASE_URL=https://yilbasikovani-api.ituacm.com -t yilbasikovani-frontend .
docker run -p 4008:80 yilbasikovani-frontend
```

`VITE_API_BASE_URL` zorunludur: tam bir `http(s)://` adresi ya da aynı origin'de `/api` gibi bir yol olmalıdır. Boş bırakılırsa build hata verir, çünkü API adresi CSP'nin `connect-src` kısmına bu değerden yazılır; adres eksik kalırsa tarayıcı bütün API isteklerini engeller. `docker compose build` bu değeri `docker-compose.yml`'den kendisi verir.

### Docker Yapısı

- **Build Stage**: Node.js 24-slim ile Vite build
- **Runtime Stage**: Nginx Alpine ile static dosya servisi
- **Port**: 80 (container içi) → 4008 (host, sadece 127.0.0.1)
- **Health Check**: `/health` endpoint'i ile container sağlığı kontrol edilir

---

## 🔗 Backend ile Entegrasyon

### Auth Akışı

Uygulama JWT tabanlı authentication kullanır:

1. **Access Token**: Bellekte (memory) saklanır, kısa ömürlüdür
2. **Refresh Token**: HTTP-only cookie olarak backend tarafından yönetilir

### API Endpoints

| Endpoint                     | Method | Açıklama                                            |
| ---------------------------- | ------ | --------------------------------------------------- |
| `/auth/login`                | POST   | Kullanıcı girişi                                    |
| `/auth/register`             | POST   | Yeni kullanıcı kaydı                                |
| `/auth/refresh`              | POST   | Access token yenileme                               |
| `/auth/logout`               | POST   | Oturum kapatma                                      |
| `/auth/logout-all`           | POST   | Tüm cihazlardan çıkış                               |
| `/auth/2fa`                  | POST   | E-posta doğrulama isteği                            |
| `/auth/verify-email`         | POST   | E-posta doğrulama (token ile)                       |
| `/me`                        | GET    | Mevcut kullanıcı bilgisi                            |
| `/me`                        | DELETE | Hesap silme (sadece REGISTRATION_OPEN fazında)      |
| `/status`                    | GET    | Uygulama durumu ve faz bilgisi                      |
| `/match`                     | GET    | Eşleşme bilgisi (partner + uyumluluk)               |
| `/match/report`              | POST   | Şikayet oluşturma                                   |
| `/questions`                 | GET    | Keşif sorularını listele                            |
| `/questions/answer`          | POST   | Soruya cevap ver                                    |
| `/questions/my-answers`      | GET    | Kendi cevaplarını getir                             |
| `/questions/partner-answers` | GET    | Partner'ın cevaplarını getir                        |
| `/status/statistics`         | GET    | Uygulama istatistikleri (henüz UI'da kullanılmıyor) |
| `/chat/messages`             | GET    | Chat geçmişi (henüz frontend'de yok)                |

### Automatic Token Refresh

`apiFetch` wrapper'ı 401 hatalarında otomatik olarak token yenileme dener:

```typescript
// 401 alındığında:
// 1. /auth/refresh endpoint'ine istek atılır
// 2. Yeni access token alınırsa, orijinal istek tekrarlanır
// 3. Refresh da başarısız olursa, kullanıcı çıkış yapar
```

### Token Güvenliği

- Access token'lar **localStorage'da değil**, bellekte (memory) saklanır
- Sayfa yenilendiğinde refresh token (HTTP-only cookie) kullanılarak yeni access token alınır
- Bu yaklaşım XSS saldırılarına karşı daha güvenlidir

---

## 🏫 Desteklenen Bölümler

Kayıt sırasında İTÜ'deki tüm bölümler arasından seçim yapılabilir:

- Bilgisayar Mühendisliği
- Yapay Zeka ve Veri Mühendisliği
- Elektrik-Elektronik Fakültesi bölümleri
- İnşaat Fakültesi bölümleri
- Makine Fakültesi bölümleri
- Mimarlık Fakültesi bölümleri
- ve diğer tüm İTÜ bölümleri...

Tam liste için `src/api/types.ts` dosyasına bakınız.

---

## 🛡️ Route Koruması

| Route                  | Erişim      | Açıklama                                                           |
| ---------------------- | ----------- | ------------------------------------------------------------------ |
| `/`                    | 🌐 Public   | Landing sayfası, giriş yapmış kullanıcılar `/home`'a yönlendirilir |
| `/home`                | 🔒 Korumalı | Ana sayfa, giriş gerektirir                                        |
| `/profile`             | 🔒 Korumalı | Profil sayfası, giriş gerektirir                                   |
| `/match-profile`       | 🔒 Korumalı | Eşleşme profili sayfası, giriş gerektirir                          |
| `/discovery-questions` | 🔒 Korumalı | Keşif soruları sayfası, giriş gerektirir                           |
| `/auth/login`          | 🌐 Public   | Giriş sayfası, giriş yapmış kullanıcılar `/home`'a yönlendirilir   |
| `/auth/register`       | 🌐 Public   | Kayıt sayfası, giriş yapmış kullanıcılar `/home`'a yönlendirilir   |
| `/auth/verify-email`   | 🌐 Public   | E-posta doğrulama sayfası, token ile erişilir                      |

Giriş yapmış kullanıcılar auth sayfalarına yönlendirilmez, otomatik olarak ana sayfaya gider.

---

## 🎨 UI Bileşenleri

Proje özel tasarımlı UI bileşenleri kullanır:

### FramedButton

Çerçeveli buton bileşeni. Link veya buton olarak kullanılabilir.

### FramedInput

Çerçeveli input bileşeni. Form input'ları için kullanılır.

### FramedOption

Çerçeveli seçenek bileşeni. Tek seçim soruları için kullanılır.

### FramedSelect

Çerçeveli select bileşeni. Dropdown seçimler için kullanılır.

### FramedCheckbox

Çerçeveli checkbox bileşeni. Çoklu seçimler için kullanılır.

### Modal

Yeniden kullanılabilir modal/dialog bileşeni. Özellikler:

- Backdrop tıklama ile kapatma
- Body scroll kilitleme
- Başlık ve kapatma butonu
- Esnek içerik alanı

### Countdown

Faz geçişleri için geri sayım bileşeni:

- Dinamik format (gün varsa gün/saat/dk, yoksa saat/dk/sn)
- Faza göre farklı başlık resimleri
- Skeleton loading durumu

---

## 📝 Geliştirme Notları

- **React Compiler**: Otomatik memoization için React Compiler kullanılmaktadır
- **TypeScript Strict Mode**: Tip güvenliği için strict mod aktiftir
- **Tailwind CSS v3**: Utility-first styling
- **Markdown İçerik**: Showcase içerikleri Markdown formatında `contents/` klasöründe tutulur
- **Token Güvenliği**: Access token'lar bellekte saklanır, localStorage kullanılmaz
- **Auto-Login**: Kayıt formunda mevcut hesap bilgileri girilirse otomatik giriş yapılır
- **Infinite Scroll**: Multi-select hobi seçiminde sonsuz kaydırma özelliği vardır
- **Responsive Design**: Tüm sayfalar mobil uyumludur

---

## 🆕 Son Geliştirmeler

### ✅ Tamamlanan Özellikler

#### 1. Eşleşme Profili Sayfası (`/match-profile`)

Eşleşilen katılımcının profilini gösteren sayfa:

- Partner'ın adı ve soyadı görüntülenir
- **Uyumluluk (Blend) Gösterimi**: Eşleşme algoritmasına göre hesaplanan uyumluluk yüzdesi progress bar ile gösterilir
- Keşif Sorularına yönlendirme butonu

```
┌─────────────────────────────────────┐
│            < Geri                   │
│                                     │
│        Ahmet Yılmaz                 │
│                                     │
│    Uyumluluk: ████████░░ %75        │
│                                     │
│      [ Keşif Soruları ]             │
│                                     │
└─────────────────────────────────────┘
```

#### 2. Keşif Soruları Sayfası (`/discovery-questions`)

Eşleşilen katılımcılarla soru-cevap etkileşimi:

```
┌─────────────────────────────────────────────────────┐
│  Keşif Soruları UI                                  │
├─────────────────────────────────────────────────────┤
│                                                     │
│  📤 Senin Soruların                                 │
│  ├── Sorduğun ve cevapladığın sorular              │
│  ├── Partner cevapladıysa her iki cevap gösterilir │
│  └── Partner henüz cevaplamamışsa "Bekleniyor..."  │
│                                                     │
│  📥 Karşı Tarafın Soruları                         │
│  ├── Partner'ın sorduğu ama senin cevaplamadığın   │
│  │   sorular "Cevapla" butonuyla gösterilir        │
│  └── Her iki taraf cevapladıysa cevaplar gösterilir│
│                                                     │
│  + Yeni Soru Sor (Modal açılır)                    │
│                                                     │
└─────────────────────────────────────────────────────┘
```

**Özellikler:**

- Karşılıklılık prensibi: Bir sorunun cevabını görmek için sen de o soruya cevap vermelisin
- Modal ile soru seçme ve cevaplama
- Hangi soruların cevaplanıp cevaplanmadığı takibi
- Kim soruyu önce sorduysa onun sorusu olarak kategorize edilir

#### 3. Hesap Silme Özelliği

`REGISTRATION_OPEN` fazında kullanıcılar hesaplarını silebilir:

- Profil sayfasında hesap silme linki
- Modal ile onay sistemi
- "Hesabımı Silmek İstiyorum" yazarak onay (Türkçe karakter normalizasyonu destekli)
- Geri alınamaz işlem uyarısı

#### 4. Geri Sayım Bileşeni (Countdown)

Ana sayfada sonraki faz için geri sayım:

- Gün > 0 ise: `GG gün HH saat MM dk` formatı
- Gün = 0 ise: `HH saat MM dk SS sn` formatı (saniye dahil)
- Faza göre dinamik başlık resmi
- Süre dolduysa "Süre doldu" mesajı

#### 5. Modal Bileşeni

Yeniden kullanılabilir modal component:

- Backdrop tıklama ile kapatma
- Scroll kilitleme (body overflow hidden)
- Başlık ve kapatma butonu
- Esnek içerik alanı

#### 6. API Layer Güncellemeleri

**match.ts:**

- `getMatchInfo()`: Eşleşme bilgisi ve uyumluluk yüzdesi

**questions.ts:**

- `getQuestions()`: Tüm keşif sorularını listele
- `getMyAnswers()`: Kullanıcının cevaplarını getir
- `getPartnerAnswers()`: Partner'ın cevaplarını getir (karşılıklılık prensibi)
- `answerQuestion()`: Soruya cevap ver

**types.ts güncellemeleri:**

- `MatchedParticipant` interface
- `MatchInfoResponse` (`common`; eski backend için isteğe bağlı `blend`)
- `DiscoveryQuestion` interface
- `QuestionAnswer` interface

#### 7. AuthContext Güncellemeleri

- `deleteAccount()` fonksiyonu eklendi
- Hesap silme sonrası otomatik çıkış

#### 8. Ana Sayfa (Home) Geliştirmeleri

**Showcase Bölümü:**

- Ana sayfada markdown içerikli showcase bölümü eklendi
- Üç ana bölüm: "Nedir?", "Nasıl Çalışır?", "Öne Çıkan Özellikler"
- İçerikler `contents/` klasöründen Markdown formatında yüklenir
- ReactMarkdown ile render edilir
- Responsive tasarım ve özel stil düzenlemeleri

**Scroll Indicator:**

- Ana sayfada aşağı kaydırma göstergesi
- Tıklanabilir, showcase bölümüne smooth scroll yapar
- Kullanıcı deneyimini iyileştirmek için eklenmiştir

**Faz Bazlı Başarı Mesajları:**

- **REGISTRATION_OPEN fazı**: E-posta doğrulanmış kullanıcılar için tebrik mesajı
- **MATCHED_PHASE fazı**: Eşleşme başarı mesajı ve görsel
- Faz durumuna göre dinamik içerik gösterimi

**E-posta Doğrulama Banner'ı:**

- E-posta doğrulanmamış kullanıcılar için uyarı banner'ı
- Doğrulama e-postası tekrar gönderme özelliği
- 30 dakika sonra otomatik silinme uyarısı
- Başarı/hata mesajları ile kullanıcı geri bildirimi

**Footer:**

- ITU ACM branding ile footer bölümü
- Tüm sayfalarda tutarlı görünüm

#### 9. Landing Sayfası

Public landing sayfası (`/`) özellikleri:

- Showcase içeriği (Home sayfası ile aynı)
- Scroll indicator
- Giriş yapmış kullanıcılar otomatik olarak `/home`'a yönlendirilir
- Giriş yapmamış kullanıcılar için uygulama tanıtımı

#### 10. Status API Geliştirmeleri

**status.ts:**

- `getStatus()`: Uygulama durumu ve faz bilgisi
- `getNextPhaseInfo()`: Sonraki faz ve hedef tarih hesaplama

**Faz Geçiş Mantığı:**

- `REGISTRATION_OPEN` → `REGISTRATION_CLOSED` (registrationDeadline)
- `REGISTRATION_CLOSED` → `MATCHED_PHASE` (matchingDate)
- `MATCHED_PHASE` → `DELIVERY_AND_CHAT_PHASE` (revealDate)
- `DELIVERY_AND_CHAT_PHASE` → `OVER`

#### 11. UI/UX İyileştirmeleri

**Ana Sayfa Navigasyon:**

- Faz durumuna göre dinamik buton gösterimi
- `MATCHED_PHASE` fazında "Arkadaşının Profili" butonu
- Her zaman "Kendi Profilin" linki

**Loading States:**

- Tüm sayfalarda tutarlı loading göstergeleri
- Skeleton loading (Countdown bileşeninde)
- Error state yönetimi

**Responsive Design:**

- Tüm sayfalar mobil uyumlu
- Showcase içeriği responsive
- Modal bileşenleri mobilde optimize edilmiş

---

## 🚧 Eksik / Geliştirme Bekleyen Özellikler

### 1. 💬 Chat Sistemi (Yüksek Öncelik)

**Durum:** Backend hazır, frontend implementasyonu yok

`DELIVERY_AND_CHAT_PHASE` fazında eşleşilen katılımcılarla gerçek zamanlı mesajlaşma.

**Gereksinimler:**

- Socket.IO client kurulumu (`socket.io-client` paketi)
- Chat sayfası/komponenti oluşturulması
- WebSocket bağlantı yönetimi
- Mesaj gönderme/alma event handler'ları
- Mesaj geçmişi REST API entegrasyonu (`GET /chat/messages`)
- Bağlantı durumu gösterimi (online/offline)

**Backend Hazır Eventler:**

```typescript
// Bağlantı
const socket = io("http://localhost:3000", {
  auth: { accessToken: "jwt_token" }
});

// Mesaj gönderme
socket.emit("sendMessage", { content: "Merhaba!" });

// Mesaj alma
socket.on("newMessage", (message) => { ... });

// Hata yakalama
socket.on("error", (error) => { ... });
```

### 2. 🔑 Şifre Sıfırlama

**Durum:** Backend hazır, frontend sayfası yok

**Gereksinimler:**

- Şifre sıfırlama isteği sayfası (email girişi)
- Yeni şifre belirleme sayfası (token ile erişim)
- `POST /auth/2fa` (scope: reset-password)
- `POST /auth/reset-password?token=xxx`

### 3. 📊 İstatistik Görüntüleme

**Durum:** Backend endpoint'i hazır (`GET /status/statistics`), frontend'de istemci fonksiyonu ve UI yok. (Kullanılmayan `getStatistics()` ve tipleri refactor2601 Faz 0'da kaldırıldı; gerektiğinde git geçmişinden geri alınabilir.)

**Potansiyel Kullanım:**

- Admin paneli için istatistik sayfası
- Kullanıcılara gösterilecek genel istatistikler
- Dashboard görünümü

### 4. 🚨 Şikayet/Report Sistemi

**Durum:** Backend hazır, frontend implementasyonu yok

Eşleşilen partner hakkında şikayet oluşturma:

```typescript
POST /match/report
{
  scope: "CHAT" | "QUESTIONS",
  description: "Şikayet açıklaması (opsiyonel)"
}
```

**Gereksinimler:**

- MatchProfile veya Chat sayfasında şikayet butonu
- Şikayet formu (scope seçimi + açıklama)
- Şikayet onay mesajı

### 5. 📧 Email Değişikliği

**Durum:** Backend template'i var, frontend yok

Backend'de `email-change.hbs` template'i mevcut, ancak:

- Email değişikliği için API endpoint'i
- Profil sayfasında email değişikliği formu
- Email doğrulama akışı

### 6. 🔒 Tüm Cihazlardan Çıkış

**Durum:** API mevcut, UI yok

```typescript
POST / auth / logout - all;
```

Profil sayfasında veya güvenlik ayarlarında "Tüm Cihazlardan Çıkış Yap" butonu eklenebilir.

### 7. 📱 Session Yönetimi UI

**Durum:** API mevcut (`/me` endpoint'i sessions döndürüyor), UI yok

```typescript
sessions: [
  {
    userAgent: 'Mozilla/5.0...',
    ip: '192.168.1.1',
    deviceId: 'device-uuid',
    createdAt: '...',
    expiresAt: '...',
  },
];
```

**Potansiyel Özellikler:**

- Aktif oturumları görüntüleme
- Belirli bir oturumu sonlandırma
- Son giriş bilgileri

---

## 📋 Öncelik Sıralaması

| Öncelik    | Özellik                | Zorluk      | Bağımlılık       |
| ---------- | ---------------------- | ----------- | ---------------- |
| 🔴 Yüksek  | Chat Sistemi           | Orta-Yüksek | Socket.IO client |
| 🟠 Orta    | Şikayet Sistemi        | Düşük       | -                |
| 🟠 Orta    | Şifre Sıfırlama        | Düşük       | -                |
| 🟡 Düşük   | Tüm Cihazlardan Çıkış  | Düşük       | -                |
| 🟡 Düşük   | Session Yönetimi       | Düşük       | -                |
| ⚪ Gelecek | Email Değişikliği      | Orta        | Backend endpoint |
| ⚪ Gelecek | İstatistik Görüntüleme | Orta        | Backend endpoint |

---

## 🚀 Production Build

Production build için:

```bash
npm run build
```

Build çıktıları `dist/` klasörüne oluşturulur. Bu dosyalar Nginx gibi bir web sunucusu ile serve edilebilir.

---

## 📄 Lisans

Bu proje İTÜ ACM tarafından geliştirilmiştir.
