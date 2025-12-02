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

```
Kullanıcı → Kayıt Formu → Backend → Veritabanı
              │
              ├── E-posta (@itu.edu.tr zorunlu)
              ├── Şifre (min 8 karakter)
              ├── İsim / Soyisim
              ├── Bölüm seçimi
              └── 11 Eşleşme Sorusu → matchSignature (20 karakter)
```

**matchSignature Yapısı:**
- İlk 11 karakter: Eşleşme sorularına verilen cevaplar (1-4 arası)
- Son 9 karakter: Rezerve (şu an '0' ile dolu)
- Örnek: `31214234120000000000`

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
│  │ (localStorage)│     │ (HTTP-only Cookie)│                   │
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

---

## 🛠 Teknolojiler

| Kategori | Teknoloji | Versiyon |
|----------|-----------|----------|
| Build Tool | [Vite](https://vitejs.dev/) | 7.2.4 |
| Framework | [React](https://react.dev/) | 19.2.0 |
| Dil | TypeScript | 5.9.x |
| Routing | React Router DOM | 7.9.6 |
| Stil | Tailwind CSS | 4.1.x |
| Optimizasyon | React Compiler | 1.0.0 |
| Linting | ESLint | 9.x |
| Paket Yönetimi | npm | - |
| Konteyner | Docker | - |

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
│   ├── auth.ts             # Auth API fonksiyonları (login, register, logout)
│   ├── config.ts           # API yapılandırması ve sabitler
│   └── types.ts            # TypeScript tip tanımları (User, Department, vb.)
│
├── components/             # Paylaşılan bileşenler
│   └── ProtectedRoute.tsx  # Auth gerektiren route wrapper'ı
│
├── contexts/               # React Context'ler
│   └── AuthContext.tsx     # Merkezi auth state yönetimi
│
├── pages/                  # Sayfa bileşenleri
│   ├── Home.tsx            # Ana sayfa (korumalı)
│   └── auth/               # Auth sayfaları
│       ├── AuthLayout.tsx  # Auth sayfaları için layout
│       ├── Login.tsx       # Giriş formu
│       └── Register.tsx    # Kayıt formu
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

---

## 🐳 Docker ile Çalıştırma

### Docker Compose

```bash
docker-compose up -d
```

Bu komut frontend'i `http://localhost:5173` adresinde çalıştırır.

### Manuel Docker Build

```bash
docker build -t itu-tree-frontend .
docker run -p 5173:5173 -v $(pwd):/app -v /app/node_modules itu-tree-frontend
```

---

## 🔗 Backend ile Entegrasyon

### Auth Akışı

Uygulama JWT tabanlı authentication kullanır:

1. **Access Token**: `localStorage`'da saklanır, kısa ömürlüdür
2. **Refresh Token**: HTTP-only cookie olarak backend tarafından yönetilir

### API Endpoints

| Endpoint | Method | Açıklama |
|----------|--------|----------|
| `/auth/login` | POST | Kullanıcı girişi |
| `/auth/register` | POST | Yeni kullanıcı kaydı |
| `/auth/refresh` | POST | Access token yenileme |
| `/auth/logout` | POST | Oturum kapatma |
| `/me` | GET | Mevcut kullanıcı bilgisi |

### Automatic Token Refresh

`apiFetch` wrapper'ı 401 hatalarında otomatik olarak token yenileme dener:

```typescript
// 401 alındığında:
// 1. /auth/refresh endpoint'ine istek atılır
// 2. Yeni access token alınırsa, orijinal istek tekrarlanır
// 3. Refresh da başarısız olursa, kullanıcı çıkış yapar
```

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
| `/` | 🔒 Korumalı | Ana sayfa, giriş gerektirir |
| `/auth/login` | 🌐 Public | Giriş sayfası |
| `/auth/register` | 🌐 Public | Kayıt sayfası |

Giriş yapmış kullanıcılar auth sayfalarına yönlendirilmez, otomatik olarak ana sayfaya gider.

---

## 📝 Geliştirme Notları

- **React Compiler**: Otomatik memoization için React Compiler kullanılmaktadır
- **TypeScript Strict Mode**: Tip güvenliği için strict mod aktiftir
- **Tailwind CSS v4**: Modern JIT compiler ile utility-first styling
