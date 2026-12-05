# Yılbaşı Kovanı Frontend — PWA Dönüşümü ve Codebase İyileştirme Yol Haritası

> Durum: **Analiz** (kod değişikliği yapılmadı) · Tarih: 2026-11-25 · Kapsam: `main` @ `2311821`

---

## 1. Özet

Uygulama küçük ve okunabilir bir React 19 + Vite 7 + TypeScript SPA (~5.3k satır TS/TSX, 9 sayfa, 1 context, 6 API modülü). Mimari temel sağlam: access token bellekte, refresh token httpOnly cookie'de, tip tanımları merkezi. Ama PWA'ya geçmeden önce çözülmesi gereken üç konu var:

1. **Asset ağırlığı.** Landing sayfası tek başına **6.1 MB'lık bir SVG** (`Image.svg`, içine gömülü 4 base64 raster) indiriyor. `public/images` toplamı ~14 MB. Service worker'ın bunları precache etmesi kabul edilemez.
2. **nginx config hataları.** Güvenlik header'larının bir kısmı hiç gönderilmiyor. Mevcut cache kuralı da `sw.js`'i 1 yıl `immutable` olarak cache'ler; bu PWA güncellemelerini kırar.
3. **Güvenlik ağı yok.** Test yok. Lint CI'da kapalı. CI workflow dosyası `.yml` uzantısı taşımadığı için **muhtemelen hiç çalışmıyor**.

### Ölçümler (2026-11-25)

| Metrik                                 | Değer                                   | Not                                          |
| -------------------------------------- | --------------------------------------- | -------------------------------------------- |
| JS bundle                              | **485 KB** (153 KB gzip), **tek chunk** | Route-level code splitting yok               |
| CSS bundle                             | 72 KB (11 KB gzip)                      | Tüm sayfa CSS'leri tek dosyada               |
| `public/images/Image.svg`              | **6.1 MB**                              | Landing'in ana görseli (LCP)                 |
| `public/images/text_*.png` (24 adet)   | 1.5 MB                                  | Başlık metinleri görsel olarak çizilmiş      |
| `fatihTerim/*.png` + `etkinlik4x5.png` | 2 MB + 2 MB                             | WebP ya da boyutlandırma yok                 |
| `<img>` etiketleri                     | 36                                      | `width/height` ve `loading="lazy"` yok (CLS) |
| ESLint                                 | 6 hata, 1 uyarı                         | CI'da devre dışı                             |
| `npm audit --omit=dev`                 | 5 açık (4 high)                         | `react-router`, `socket.io-parser`, `ws`     |
| Test                                   | 0                                       | —                                            |

---

## 2. Bulgular

> Bu bölüm refactor öncesindeki (Faz 0–4) ilk analizi anlatıyor; buradaki bulguların çoğu kapandı. Güncel durum ve açık maddeler: [kod-analizi-2026-12.md](./kod-analizi-2026-12.md).

Önem: 🔴 Kritik · 🟠 Yüksek · 🟡 Orta · ⚪ Düşük

### 2.1 Güvenlik

| ID     | Önem | Bulgu                                                                                                                                                                                                                                                                                                                                                                                       | Konum                                                                                                                             |
| ------ | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| SEC-1  | 🔴   | **`server_name _` satırının sonunda `;` eksik.** nginx bir sonraki satırı da sunucu adı olarak okuyor (`add_header`, `X-Content-Type-Options`, `nosniff`). Bu yüzden `X-Content-Type-Options` header'ı **gönderilmiyor**.                                                                                                                                                                   | [nginx.conf:3](../nginx.conf)                                                                                                     |
| SEC-2  | 🔴   | **nginx `add_header` kalıtımı:** bir `location` bloğu kendi `add_header`'ını tanımlayınca server seviyesindeki header'lar o blokta düşer. Asset'ler ve **`index.html`** `X-Frame-Options` ile `Referrer-Policy` olmadan sunuluyor (clickjacking koruması fiilen yok).                                                                                                                       | [nginx.conf:15-24](../nginx.conf)                                                                                                 |
| SEC-3  | 🟠   | Bağımlılık açıkları: `react-router@7.9` (open redirect/XSS advisory'leri; çoğu SSR'a özgü ama `<Link>`/`useNavigate` open-redirect'i SPA'yı da etkiliyor), `socket.io-parser` ve `ws` (DoS). `npm audit fix` ile çözülüyor.                                                                                                                                                                 | `package-lock.json`                                                                                                               |
| SEC-4  | 🟠   | **Content-Security-Policy yok.** Uygulama inline script kullanmıyor, sıkı bir CSP kolayca uygulanabilir (`default-src 'self'; connect-src 'self' https://yilbasikovani-api.ituacm.com wss://yilbasikovani-api.ituacm.com; img-src 'self' data:; frame-ancestors 'none'`). HSTS de yok (TLS upstream'de sonlanıyorsa orada eklenmeli). `X-XSS-Protection` artık kullanılmıyor, kaldırılmalı. | [nginx.conf](../nginx.conf)                                                                                                       |
| SEC-5  | 🟠   | **İki ayrı refresh implementasyonu var.** `refreshAccess()` (auth.ts) ile `refreshAccessToken()` (apiFetch.ts) birbirinden habersiz. StrictMode çift mount'ta ya da paralel 401'lerde aynı anda iki `/auth/refresh` gidebilir. Backend refresh-token rotation ve reuse detection yapıyorsa kullanıcının oturumu düşer.                                                                      | [apiFetch.ts:50](../src/api/apiFetch.ts), [auth.ts:59](../src/api/auth.ts), [AuthContext.tsx:48](../src/contexts/AuthContext.tsx) |
| SEC-6  | 🟡   | Refresh başarısız olunca `apiFetch` sadece token'ı siliyor; `AuthContext` hâlâ `isAuthenticated: true` kalıyor. Global bir "oturum düştü" sinyali (event/callback) yok.                                                                                                                                                                                                                     | [apiFetch.ts:128](../src/api/apiFetch.ts)                                                                                         |
| SEC-7  | 🟡   | Socket, token'ı **oluşturulduğu anda** yakalıyor. Access token süresi dolduktan sonra yapılan otomatik reconnect eski token ile reddediliyor ve refresh denenmiyor. `auth` bir callback olmalı (`auth: cb => cb({ accessToken: getAccessToken() })`) ve `connect_error`'da refresh yapılmalı.                                                                                               | [chat.ts:27](../src/api/chat.ts)                                                                                                  |
| SEC-8  | 🟡   | Doğrulama ve şifre sıfırlama token'ları backend'e **query string** ile POST ediliyor (`?token=`). Bu token'lar sunucu ya da proxy access log'larına düşer. Body'de gönderilmeli (backend değişikliği gerekir).                                                                                                                                                                              | [auth.ts:121,148](../src/api/auth.ts)                                                                                             |
| SEC-9  | 🟡   | `matchSignature` istemcide üretiliyor ve olduğu gibi gönderiliyor. Backend'in format, uzunluk ve alfabe doğrulaması yaptığı teyit edilmeli. Aynı şekilde `@itu.edu.tr` kontrolü (`endsWith`) sadece UX amaçlı; asıl doğrulama sunucuda olmalı.                                                                                                                                              | [Register.tsx:98](../src/pages/auth/Register.tsx), [Login.tsx:22](../src/pages/auth/Login.tsx)                                    |
| SEC-10 | ⚪   | `FramedInput` `autoComplete` prop'u almıyor. Şifre yöneticileri için `email`/`current-password`/`new-password` verilemiyor.                                                                                                                                                                                                                                                                 | [FramedInput.tsx](../src/components/ui/FramedInput/FramedInput.tsx)                                                               |
| SEC-11 | ⚪   | `Chat.tsx`'te "User ID = participant ID" varsayımı yorumla belgelenmiş. Backend bu eşleşmeyi değiştirirse kendi mesajları karşı tarafınki gibi görünür.                                                                                                                                                                                                                                     | [Chat.tsx:47](../src/pages/Chat.tsx)                                                                                              |

### 2.2 Performans

| ID      | Önem   | Bulgu                                                                                                                                                                 | Öneri                                                                                                              |
| ------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| PERF-1  | 🔴     | `Image.svg` 6.1 MB (içinde base64 PNG'ler) ve landing'in LCP görseli.                                                                                                 | Raster'ı çıkarıp AVIF/WebP'ye çevir (`<picture>` + `srcset`), hedef ≤150 KB.                                       |
| PERF-2  | 🟠     | Tek 485 KB'lık JS chunk. `socket.io-client` sadece `/chat`'te, `react-markdown` sadece statik içerikte kullanılıyor ama hepsi ilk yüklemede iniyor.                   | `React.lazy` ile route bazlı split. Hedef ilk yük ≤ 80 KB gzip.                                                    |
| PERF-3  | 🟠     | `react-markdown` (+ remark/unified zinciri) sadece **build-time'da sabit** 4 markdown dosyasını render ediyor.                                                        | Markdown'ı build'de HTML/JSX'e derle (ör. `vite-plugin-markdown` ya da elle JSX) ve bağımlılığı kaldır.            |
| PERF-4  | 🟠     | 24 adet `text_*.png` (1.5 MB) başlıkları görsel olarak çiziyor. Blackhood fontu zaten projede.                                                                        | Mümkün olanları fontla gerçek metne çevir (erişilebilirlik ve SEO da kazanır), kalanları WebP'ye.                  |
| PERF-5  | 🟠     | `fatihTerim/*.png` (2 MB), `etkinlik4x5.png` (2 MB, her yeni oturumda landing'de modal olarak açılıyor).                                                              | Resize + WebP. Modal görseli lazy yüklensin.                                                                       |
| PERF-6  | 🟡     | `getStatus()` aynı sayfada birden çok kez çağrılıyor (Home + Countdown, Chat, Profile, MatchProfile). Cache ya da paylaşım yok.                                       | Tek bir `StatusProvider` ya da TanStack Query (stale-while-revalidate). PWA offline senaryosuna da zemin hazırlar. |
| PERF-7  | 🟡     | `<img>`'lerde `width`/`height`, `loading="lazy"`, `decoding="async"` yok, bu da CLS'e yol açıyor.                                                                     | Tüm görsellere boyut ver. Fold altındakilere lazy ekle.                                                            |
| PERF-8  | 🟡     | Font `.ttf` olarak ve preload edilmeden yükleniyor.                                                                                                                   | `woff2`'ye çevir ve `<link rel="preload" as="font" crossorigin>` ekle.                                             |
| PERF-9  | ~~🟡~~ | ~~Tailwind kurulu ama hiçbir TSX'te utility class kullanılmıyor.~~ **Düzeltme (Faz 2):** Bu bulgu yanlıştı. Tailwind 22 CSS dosyasında `@apply` ile kullanılıyor.     | Tailwind kalıyor.                                                                                                  |
| PERF-10 | ⚪     | `Chat.tsx` her tuş vuruşunda `getComputedStyle` çağırıyor, `!important` inline stiller ve çift `requestAnimationFrame` kullanıyor (buton boyutunu senkronlamak için). | CSS (`align-items: stretch`, `aspect-ratio: 1`) veya `field-sizing: content` ile çöz.                              |
| PERF-11 | ⚪     | Chat ilk 100 mesajı çekiyor, sonrası için "daha fazla yükle" yok. Liste sanallaştırılmamış.                                                                           | Sayfalama (API zaten `hasMore` dönüyor).                                                                           |

### 2.3 Clean Code

| ID    | Önem | Bulgu                                                                                                                                                                                                                     | Konum                                                                                                                |
| ----- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| CC-1  | 🟠   | **4 farklı modal implementasyonu var:** `Modal`, `AnnouncementModal`, `ChatAnnouncementModal` ve DiscoveryQuestions içindeki inline modal. Hiçbirinde focus trap, `Escape` ile kapatma, `role="dialog"`/`aria-modal` yok. | `components/`, [DiscoveryQuestions.tsx:249](../src/pages/DiscoveryQuestions.tsx)                                     |
| CC-2  | 🟡   | `Landing` ve `Home`'daki showcase bölümleri ve footer birebir kopya.                                                                                                                                                      | [Landing.tsx:52](../src/pages/Landing.tsx), [Home.tsx:158](../src/pages/Home.tsx)                                    |
| CC-3  | 🟡   | "Yükleniyor..." 7 dosyada farklı inline stillerle tekrar ediyor. "< Geri" linki 15 yerde. `PublicOnlyRoute` ile `ProtectedRoute` aynı loading bloğunu kopyalıyor.                                                         | `App.tsx:20`, `ProtectedRoute.tsx`                                                                                   |
| CC-4  | 🟡   | Her sayfa aynı `useEffect + useState(loading/error) + try/catch/finally` kalıbını elle tekrarlıyor.                                                                                                                       | Tüm sayfalar                                                                                                         |
| CC-5  | 🟡   | `Register.tsx` (474 satır) içinde soru verisi, imza üretimi, validasyon ve adım makinesi bir arada. Magic number'lar var (`Array(10)`, `15`, `5`).                                                                        | [Register.tsx](../src/pages/auth/Register.tsx)                                                                       |
| CC-6  | 🟡   | Hata kodu eşleştirmesi `err.message.includes('Token used')` gibi **mesaj metnine** dayanıyor.                                                                                                                             | [VerifyEmail.tsx:49](../src/pages/auth/VerifyEmail.tsx), [ResetPassword.tsx:72](../src/pages/auth/ResetPassword.tsx) |
| CC-7  | 🟡   | Scroll-to-top hack'i iki yerde var (`main.tsx` global ve `ScrollToTop`), ikisinde de 4 timeout.                                                                                                                           | [main.tsx:8-54](../src/main.tsx), [ScrollToTop.tsx](../src/components/ScrollToTop.tsx)                               |
| CC-8  | ⚪   | `questions.find(...)!` non-null assertion runtime'da çökebilir.                                                                                                                                                           | [DiscoveryQuestions.tsx:217](../src/pages/DiscoveryQuestions.tsx)                                                    |
| CC-9  | ⚪   | Kalıcı içerik kodun içine gömülü: X/Twitter linki, "26 Aralık 17:00 MekanSAL" etkinlik metni. Config ya da içerik dosyasına taşınmalı.                                                                                    | [AnnouncementModal.tsx:46](../src/components/AnnouncementModal.tsx), [Chat.tsx:381](../src/pages/Chat.tsx)           |
| CC-10 | ⚪   | Girinti bozuklukları (`catch` blokları), türkçe/ingilizce karışık yorumlar, `className` string birleştirmeleri.                                                                                                           | Çeşitli                                                                                                              |
| CC-11 | ⚪   | React Compiler açık olduğu için `useCallback` sarmalayıcıları gereksiz.                                                                                                                                                   | `AuthContext.tsx`, `DiscoveryQuestions.tsx`                                                                          |

### 2.4 Tech-Debt

| ID   | Önem | Bulgu                                                                                                                                                                                                                                 |
| ---- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TD-1 | 🔴   | **CI workflow dosyası `.github/workflows/testbuild` uzantısız.** GitHub Actions sadece `.yml`/`.yaml` dosyalarını çalıştırır, yani PR build kontrolü fiilen yok. Lint adımı da yorum satırı.                                          |
| TD-2 | 🟠   | Hiç test yok (unit, component ya da e2e).                                                                                                                                                                                             |
| TD-3 | 🟠   | Lint kırık: 6 hata (kullanılmayan değişkenler, `react-refresh/only-export-components`), 1 `exhaustive-deps` uyarısı. ESLint `ecmaVersion: 2020` iken TS target ES2022. Type-aware lint kapalı.                                        |
| TD-4 | 🟡   | **Ölü kod ve asset'ler:** `getStatistics`, `logoutAllApi`, `APP_STATE_LABELS`, `CAMPUS_LABELS`, `statistic*.svg` (4), `react.svg`, `vite.svg`, `Logo_legacy.png`, `bg_hobby.svg`, `frameP.svg`, `modalbox.svg`, `nginx.conf.example`. |
| TD-5 | 🟡   | `@types/react-router-dom@5` gereksiz; v7 kendi tiplerini getiriyor ve v5 tipleri çakışma riski taşıyor.                                                                                                                               |
| TD-6 | 🟡   | `authDevNotes.md` güncel değil (token'ın `localStorage`'da tutulduğunu söylüyor). README 921 satır ve kod içi dokümanla örtüşüyor.                                                                                                    |
| TD-7 | 🟡   | Manifest `public/favicon/` altında. `theme_color: #ffffff` uygulamanın gerçek rengiyle (`#1e351f`) uyumsuz.                                                                                                                           |
| TD-8 | ⚪   | `docker-compose` healthcheck'i (`curl /`) ile Dockerfile `HEALTHCHECK`'i (`wget /health`) farklı. Node 20 Nisan 2026 itibarıyla EOL oldu, Node 22/24'e geçilmeli. `package.json` `version: 0.0.0`.                                    |
| TD-9 | ⚪   | `baseline-browser-mapping` ve `caniuse-lite` verisi eski (build uyarısı).                                                                                                                                                             |

---

## 3. PWA Tasarımı

### 3.1 Mevcut durum

- ✅ `site.webmanifest` var (192/512 ikon, `display: standalone`)
- ❌ Service worker yok
- ❌ Manifest'te `start_url`, `scope`, `id`, `lang`, `description`, maskable ikon, screenshot yok
- ❌ iOS meta tag'leri yok (`apple-mobile-web-app-capable`, `status-bar-style`, splash)
- ❌ nginx, `sw.js`'i 1 yıl `immutable` cache'liyor (`.js` regex'i yüzünden)

### 3.2 Önerilen yaklaşım: `vite-plugin-pwa` (Workbox, `generateSW`)

| Kaynak                                        | Strateji                                                                               | Gerekçe                                                                                |
| --------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| App shell (hash'li JS/CSS, `index.html`)      | **Precache**                                                                           | Vite hash'leri sayesinde versiyonlama otomatik                                         |
| `/images/*`, `/fonts/*`                       | **CacheFirst** + expiration (maks. 60 kayıt, 30 gün)                                   | Statik, sık değişmiyor. Precache'e **koyma** (boyut).                                  |
| `GET /status`                                 | **StaleWhileRevalidate** (kısa TTL)                                                    | Offline'da son faz bilgisini ve geri sayımı gösterebilmek için                         |
| `GET /match`, `/questions*`, `/chat/messages` | **NetworkFirst** (timeout 3 sn), opsiyonel                                             | Offline'da son görüleni göster. Kişisel veri olduğu için logout'ta cache temizlenmeli. |
| `/auth/*`, `/me`, tüm `POST` istekleri        | **NetworkOnly**                                                                        | Kimlik doğrulama yanıtları asla cache'lenmemeli                                        |
| Socket.IO / WebSocket                         | —                                                                                      | SW kapsamı dışında. UI'da "çevrimdışı" durumu göster.                                  |
| Navigasyon (SPA route'ları)                   | `navigateFallback: /index.html` (`/auth/verify-email` ve `/auth/reset-password` dahil) |                                                                                        |

**Güncelleme stratejisi:** `registerType: 'prompt'` ve "Yeni sürüm hazır, yenile" toast'ı. Etkinlik süresince (faz geçişleri) kullanıcıların eski bundle'da takılmaması kritik.

**Önemli tuzaklar:**

1. **nginx:** `sw.js`, `registerSW.js`, `manifest.webmanifest` için `Cache-Control: no-cache` olan ayrı bir `location` bloğu tanımlanmalı ve bu blok regex'ten **önce** gelmeli. Bu blokta güvenlik header'ları da tekrar edilmeli (SEC-2).
2. **iOS standalone ve cookie'ler:** iOS'ta ana ekrana eklenmiş PWA'nın cookie deposu Safari'den ayrı. Kullanıcı PWA içinde bir kez daha giriş yapmak zorunda kalacak. API farklı origin'de olduğu için (`yilbasikovani-api.ituacm.com`) refresh cookie'si `SameSite=None; Secure` olmalı. ITP üçüncü taraf cookie'leri kısıtlayabilir. **Öneri:** API'yi aynı site altına proxy'lemek (`/api` → backend; `nginx.conf.example` zaten bu kurguyu gösteriyor). Bu hem cookie sorununu hem CSP'yi basitleştirir.
3. **E-posta linkleri:** Doğrulama ve sıfırlama linkleri tarayıcıda açılır, PWA'da değil. Akışın her iki bağlamda da çalıştığı test edilmeli.
4. **Logout:** Kişisel API cache'leri (`match`, `questions`, `chat`) `caches.delete` ile temizlenmeli.
5. **Viewport:** `100vh` ve `-webkit-fill-available` hack'leri standalone modda farklı davranır. `100dvh` ve `env(safe-area-inset-*)` kullanılmalı.

### 3.3 Opsiyonel: Web Push

Faz değişimleri ("Eşleşmen hazır!") ve yeni chat mesajı bildirimleri için. Backend'de VAPID anahtarları, abonelik endpoint'i ve gönderim servisi gerekir. iOS'ta sadece ana ekrana eklenmiş PWA'da çalışır (16.4+). Etkinliğin kısa süreli olduğu düşünülürse **maliyet/fayda sonraya bırakılabilir**.

---

## 4. Yol Haritası

Sıralamanın mantığı: önce güvenlik ağı ve kritik düzeltmeler gelir. Ardından asset diyeti yapılır, çünkü precache boyutunu belirliyor. PWA bundan sonra gelir. Refactor işleri PWA'dan bağımsız ilerleyebilir.

### Faz 0 — Acil düzeltmeler _(~0.5–1 gün)_

| #   | İş                                                                                                                                                 | Bulgu        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 0.1 | `nginx.conf`: `;` düzelt, güvenlik header'larını `include` snippet'i ile her `location`'a uygula (ya da `always` ile), `X-XSS-Protection`'ı kaldır | SEC-1, SEC-2 |
| 0.2 | `npm audit fix` (react-router ≥ 7.17, socket.io-client güncel), build ve smoke test                                                                | SEC-3        |
| 0.3 | Workflow'u `.github/workflows/ci.yml` olarak yeniden adlandır, lint adımını aç                                                                     | TD-1         |
| 0.4 | 6 lint hatasını düzelt                                                                                                                             | TD-3         |

### Faz 1 — Güvenlik ağı ve tooling _(~2–3 gün)_

| #   | İş                                                                                                                                                | Bulgu            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1.1 | Vitest + React Testing Library kur. `apiFetch` (refresh/retry), `AuthContext`, `generateMatchSignature`, `getNextPhaseInfo` için unit testler yaz | TD-2             |
| 1.2 | Playwright ile kritik akışların smoke e2e testleri: landing → kayıt → home, login → match → chat (API mock'lu)                                    | TD-2             |
| 1.3 | CI'a `tsc`, `lint`, `test`, `build` adımlarını ve bundle boyutu bütçesini ekle (ör. `size-limit`)                                                 | TD-1             |
| 1.4 | ESLint: `ecmaVersion: latest`, `tseslint.configs.recommendedTypeChecked`, `jsx-a11y`                                                              | TD-3             |
| 1.5 | Ölü kod ve asset temizliği, `@types/react-router-dom`'u kaldır, `authDevNotes.md`'yi güncelle ya da sil                                           | TD-4, TD-5, TD-6 |
| 1.6 | Node 22 LTS (Dockerfile ve CI), healthcheck'leri `/health`'te birleştir                                                                           | TD-8             |

### Faz 2 — Performans ve asset diyeti _(~3–4 gün)_ — PWA'nın ön koşulu

| #   | İş                                                                                                      | Bulgu          | Hedef              |
| --- | ------------------------------------------------------------------------------------------------------- | -------------- | ------------------ |
| 2.1 | `Image.svg` → AVIF/WebP + `<picture>`                                                                   | PERF-1         | 6.1 MB → ≤150 KB   |
| 2.2 | `text_*.png` başlıklarını fontla metne çevir (ya da WebP)                                               | PERF-4         | 1.5 MB → ~0        |
| 2.3 | `fatihTerim`, `etkinlik4x5` → resize + WebP                                                             | PERF-5         | 4 MB → ≤400 KB     |
| 2.4 | Görsel pipeline'ı: `vite-imagetools` ya da build script'i (elle optimizasyonun tekrar bozulmaması için) | —              |                    |
| 2.5 | Route-level `React.lazy` + `Suspense` (Chat, DiscoveryQuestions, Register, auth sayfaları)              | PERF-2         | İlk JS ≤80 KB gzip |
| 2.6 | `react-markdown`'ı kaldır, markdown'ı build-time'da derle                                               | PERF-3         |                    |
| 2.7 | `<img>`'lere `width/height/loading/decoding` ekle, fontu woff2'ye çevirip preload et                    | PERF-7, PERF-8 | CLS < 0.1          |
| 2.8 | ~~Tailwind'i kaldır ya da benimse~~ — gerek yok, `@apply` ile kullanılıyor                              | PERF-9         |                    |
| 2.9 | Lighthouse CI'ı pipeline'a ekle (mobil, performans ≥ 90)                                                | —              |                    |

### Faz 3 — PWA _(~3–4 gün)_

| #    | İş                                                                                                                                                                                                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 3.1  | `vite-plugin-pwa` kur. Manifest'i plugin üzerinden üret: `id`, `start_url: "/"`, `scope`, `lang: "tr"`, `theme_color/background_color: #1e351f`, `description`, maskable 512 ikon, `screenshots` (install UI için) |
| 3.2  | Workbox runtime caching kurallarını yaz (bkz. §3.2 tablo). Auth endpoint'leri NetworkOnly olacak.                                                                                                                  |
| 3.3  | nginx: SW ve manifest için `no-cache` location'ı, `.webmanifest` MIME tipi                                                                                                                                         |
| 3.4  | `registerType: 'prompt'` ile güncelleme toast'ı                                                                                                                                                                    |
| 3.5  | Offline UX: global `navigator.onLine` göstergesi, chat'te "çevrimdışı" durumu, offline'da son `status` ile geri sayım                                                                                              |
| 3.6  | iOS meta tag'leri, splash ekranları, `100dvh` ve safe-area düzeltmeleri                                                                                                                                            |
| 3.7  | "Ana ekrana ekle" yönlendirmesi (`beforeinstallprompt` + iOS için talimat banner'ı)                                                                                                                                |
| 3.8  | Logout'ta kişisel cache'leri temizle                                                                                                                                                                               |
| 3.9  | **Karar:** API'yi aynı origin'e proxy'le (`/api`). iOS cookie ve CSP sorunlarını çözer, backend ve DevOps ile koordinasyon gerekir.                                                                                |
| 3.10 | Doğrulama: Lighthouse PWA denetimi, Android Chrome ve iOS Safari'de kurulum, offline ve güncelleme testleri                                                                                                        |

### Faz 4 — Mimari ve clean code refactor _(~4–5 gün, Faz 2–3 ile paralel yürüyebilir)_

| #    | İş                                                                                                                                                                                                        | Bulgu               |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| 4.1  | **Auth katmanı:** tek refresh fonksiyonu (dedupe'lu, tek promise), `onSessionExpired` callback'i ile `AuthContext`'i logout'a zorla. Socket `auth`'u callback olsun, `connect_error`'da refresh yapılsın. | SEC-5, SEC-6, SEC-7 |
| 4.2  | **Veri katmanı:** TanStack Query (ya da hafif bir `useAsync` hook'u + `StatusProvider`). `getStatus` tekrarlarını kaldır, loading/error kalıbını tekilleştir.                                             | PERF-6, CC-4        |
| 4.3  | **Ortak UI:** tek erişilebilir `Modal` (focus trap, Esc, `aria-modal`, portal). `Loader`, `BackLink`, `Showcase` ve `Footer` bileşenleri.                                                                 | CC-1, CC-2, CC-3    |
| 4.4  | `Register`'ı böl: `registrationQuestions.ts` (veri), `matchSignature.ts` (saf fonksiyon ve test), `useRegisterWizard` (adım makinesi). Magic number'lar sabitlere taşınsın.                               | CC-5                |
| 4.5  | Hata kodlarını backend `code` alanına bağla, mesaj eşleştirmeyi kaldır. Merkezi `errorMessages.ts`.                                                                                                       | CC-6                |
| 4.6  | `Chat.tsx`: boyut senkronizasyon JS'ini CSS'e taşı, `useChatSocket` hook'u yaz, sayfalama ekle                                                                                                            | PERF-10, PERF-11    |
| 4.7  | Scroll hack'lerini tek yerde topla (ya da React Router `<ScrollRestoration>` kullan)                                                                                                                      | CC-7                |
| 4.8  | İçerik ve konfigürasyon (etkinlik tarihi, sosyal link, duyuru görseli) `src/config/` altına                                                                                                               | CC-9                |
| 4.9  | `FramedInput` için `autoComplete` ve `...rest` prop yayılımı                                                                                                                                              | SEC-10              |
| 4.10 | Prettier + `lint-staged` ile format standardı                                                                                                                                                             | CC-10               |

### Faz 5 — Sertleştirme ve opsiyoneller _(backlog)_

- ✅ **Admin paneli:** `/admin` rotasında, backend'in `/admin/*` API'sinin tamamı (`place` hariç). Ayrıntı ve erişim kuralı: [yeni-ozellikler-2026-12.md §7](./backend/yeni-ozellikler-2026-12.md). Açık iş: backend'de kullanıcı hesabına bağlı admin rolü (şimdilik buton `VITE_ADMIN_EMAILS` ile gösteriliyor, giriş tek admin hesabıyla).

- CSP'yi önce `Content-Security-Policy-Report-Only` ile devreye al, sonra zorunlu yap (SEC-4)
- Token'ların query string yerine body'de gönderilmesi (backend ile, SEC-8)
- `matchSignature` ve e-posta domain doğrulamasının backend'de teyidi (SEC-9)
- Web Push bildirimleri (§3.3)
- Hata izleme (Sentry ya da benzeri). Prod'daki `console.error`'lar yerine.
- Erişilebilirlik denetimi (axe): görsel başlıklar, `onClick`'li `div`/`span`'ler (`profile-delete-link`, scroll indicator, soru seçenekleri) → `button`

---

## 5. Açık Kararlar

| Karar             | Seçenekler                                  | Öneri                                                                          |
| ----------------- | ------------------------------------------- | ------------------------------------------------------------------------------ |
| API origin        | Ayrı subdomain (mevcut) / aynı origin proxy | **Aynı origin proxy.** PWA, iOS cookie ve CSP için en temiz yol.               |
| Tailwind          | Kaldır / benimse                            | **Kalıyor.** CSS'te `@apply` ile kullanılıyor (ilk analizdeki bulgu yanlıştı). |
| Veri katmanı      | TanStack Query / custom hook                | Offline + PWA hedefi varsa **TanStack Query** (persist eklentisi ile).         |
| Başlık görselleri | Fontla metin / WebP                         | Tasarım uygunsa **fontla metin.**                                              |
| Push bildirimleri | Şimdi / sonra                               | **Sonra.** Backend maliyeti var, etkinlik kısa süreli.                         |

## 6. Başarı Kriterleri

- Lighthouse (mobil): Performans ≥ 90, Erişilebilirlik ≥ 90, En İyi Uygulamalar = 100, PWA kurulabilir
- İlk yükleme: JS ≤ 80 KB gzip, toplam transfer (landing) ≤ 500 KB
- `npm audit --omit=dev`: 0 high/critical
- CI: tsc + lint + test + build + bundle bütçesi zorunlu
- securityheaders.com: A
