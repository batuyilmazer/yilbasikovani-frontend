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

**matchSignature Yapısı:**
- İlk 5 karakter: Multi-select hobi cevapları (alfabetik sıralı, A-Z ve a-z)
- Sonraki 10 karakter: Single-choice soru cevapları (1-4 arası)
- Son 5 karakter: Rezerve (şu an '0' ile dolu)
- Toplam: 20 karakter
- Örnek: `ABCDE1234123400000` (5 hobi + 10 soru cevabı + 5 sıfır)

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
WEIGHTS = [3, 3, 3, 1, 1, 1, 1, 1, 1, 1, 1]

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

| Özellik | REGISTRATION_OPEN | REGISTRATION_CLOSED | MATCHED_PHASE | DELIVERY_AND_CHAT |
|---------|:-----------------:|:-------------------:|:-------------:|:-----------------:|
| Kayıt | ✅ | ❌ | ❌ | ❌ |
| Giriş | ✅ | ✅ | ✅ | ✅ |
| Eşleşme Görme | ❌ | ❌ | ✅ | ✅ |
| Keşif Soruları | ❌ | ❌ | ✅ | ✅ |
| Chat | ❌ | ❌ | ❌ | ✅ |

### 📊 Durum ve Geri Sayım Sistemi

Ana sayfada kullanıcılar:
- Mevcut uygulama fazını görebilir
- Sonraki faz için geri sayım görebilir (gün, saat, dakika, saniye)
- Faz geçişlerini takip edebilir

---

## 🛠 Teknolojiler

| Kategori | Teknoloji | Versiyon |
|----------|-----------|----------|
| Build Tool | [Vite](https://vitejs.dev/) | 7.2.4 |
| Framework | [React](https://react.dev/) | 19.2.0 |
| Dil | TypeScript | 5.9.x |
| Routing | React Router DOM | 7.9.6 |
| Stil | Tailwind CSS | 3.4.x |
| Markdown | react-markdown | 10.1.0 |
| Optimizasyon | React Compiler | 1.0.0 |
| Linting | ESLint | 9.x |
| Paket Yönetimi | npm | - |
| Konteyner | Docker | - |
| Web Server | Nginx | - |

---

## 📦 Kurulum

### Gereksinimler

- Node.js v20 veya üzeri
- npm
- (Opsiyonel) Docker & Docker Compose

### Adımlar

1. **Projeyi klonlayın**

   ```bash
   git clone <repository-url>
   cd itu_tree_frontend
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

---

## 📁 Proje Yapısı

```
src/
├── api/                    # API iletişim katmanı
│   ├── apiFetch.ts         # HTTP client wrapper (token yönetimi, retry logic)
│   ├── auth.ts             # Auth API fonksiyonları (login, register, logout, email verification)
│   ├── config.ts           # API yapılandırması ve sabitler
│   ├── status.ts           # Uygulama durumu ve faz bilgisi API'leri
│   └── types.ts            # TypeScript tip tanımları (User, Department, AppState, vb.)
│
├── components/             # Paylaşılan bileşenler
│   ├── ProtectedRoute.tsx  # Auth gerektiren route wrapper'ı
│   └── ui/                 # Özel UI bileşenleri
│       ├── FramedButton/   # Çerçeveli buton bileşeni
│       ├── FramedInput/    # Çerçeveli input bileşeni
│       ├── FramedOption/   # Çerçeveli seçenek bileşeni
│       └── FramedSelect/   # Çerçeveli select bileşeni
│
├── contents/               # Markdown içerik dosyaları
│   ├── showcase_What.md    # "Nedir?" bölümü içeriği
│   ├── showcase_How.md     # "Nasıl Çalışır?" bölümü içeriği
│   └── showcase_Extras.md  # "Öne Çıkan Özellikler" içeriği
│
├── contexts/               # React Context'ler
│   └── AuthContext.tsx     # Merkezi auth state yönetimi
│
├── pages/                  # Sayfa bileşenleri
│   ├── Home.tsx            # Ana sayfa (korumalı, faz durumu, geri sayım)
│   ├── Landing.tsx          # Landing sayfası (public, showcase içeriği)
│   ├── Profile.tsx         # Profil sayfası (korumalı)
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

| Değişken | Varsayılan | Açıklama |
|----------|------------|----------|
| `VITE_API_BASE_URL` | `/api` | Backend API base URL |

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

| Script | Açıklama |
|--------|----------|
| `npm run dev` | Development sunucusunu başlatır (HMR aktif) |
| `npm run build` | Production build oluşturur |
| `npm run preview` | Production build'i önizler |
| `npm run lint` | ESLint ile kod kalitesi kontrolü |
| `npm run clean` | Build çıktılarını temizler |
| `npm run clean:all` | Tüm bağımlılıkları ve build çıktılarını temizler |
| `npm run clean:docker` | Docker container ve image'ları temizler |
| `npm run clean:docker:all` | Docker volume'lar dahil tüm Docker kaynaklarını temizler |
| `npm run clean:full` | Build ve Docker temizliği birlikte |

---

## 🐳 Docker ile Çalıştırma

### Docker Compose

```bash
docker-compose up -d
```

Bu komut frontend'i `http://localhost:4006` adresinde çalıştırır.

**Not:** Production build Nginx ile serve edilir.

### Manuel Docker Build

```bash
docker build -t itu-tree-frontend .
docker run -p 4006:80 itu-tree-frontend
```

### Docker Yapısı

- **Build Stage**: Node.js 20-slim ile Vite build
- **Runtime Stage**: Nginx Alpine ile static dosya servisi
- **Port**: 80 (container içi) → 4006 (host)
- **Health Check**: `/health` endpoint'i ile container sağlığı kontrol edilir

---

## 🔗 Backend ile Entegrasyon

### Auth Akışı

Uygulama JWT tabanlı authentication kullanır:

1. **Access Token**: Bellekte (memory) saklanır, kısa ömürlüdür
2. **Refresh Token**: HTTP-only cookie olarak backend tarafından yönetilir

### API Endpoints

| Endpoint | Method | Açıklama |
|----------|--------|----------|
| `/auth/login` | POST | Kullanıcı girişi |
| `/auth/register` | POST | Yeni kullanıcı kaydı |
| `/auth/refresh` | POST | Access token yenileme |
| `/auth/logout` | POST | Oturum kapatma |
| `/auth/logout-all` | POST | Tüm cihazlardan çıkış |
| `/auth/2fa` | POST | E-posta doğrulama isteği |
| `/auth/verify-email` | POST | E-posta doğrulama (token ile) |
| `/me` | GET | Mevcut kullanıcı bilgisi |
| `/status` | GET | Uygulama durumu ve faz bilgisi |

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

| Route | Erişim | Açıklama |
|-------|--------|----------|
| `/` | 🌐 Public | Landing sayfası, giriş yapmış kullanıcılar `/home`'a yönlendirilir |
| `/home` | 🔒 Korumalı | Ana sayfa, giriş gerektirir |
| `/profile` | 🔒 Korumalı | Profil sayfası, giriş gerektirir |
| `/auth/login` | 🌐 Public | Giriş sayfası, giriş yapmış kullanıcılar `/home`'a yönlendirilir |
| `/auth/register` | 🌐 Public | Kayıt sayfası, giriş yapmış kullanıcılar `/home`'a yönlendirilir |
| `/auth/verify-email` | 🌐 Public | E-posta doğrulama sayfası, token ile erişilir |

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

## 🚀 Production Build

Production build için:

```bash
npm run build
```

Build çıktıları `dist/` klasörüne oluşturulur. Bu dosyalar Nginx gibi bir web sunucusu ile serve edilebilir.

---

## 📄 Lisans

Bu proje İTÜ ACM tarafından geliştirilmiştir.
