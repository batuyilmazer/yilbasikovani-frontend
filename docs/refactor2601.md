# Refactor 2601 — İlerleme Takibi

Kaynak plan: [ROADMAP.md](./ROADMAP.md) · Başlangıç: 2026-11-25 · Branch: `main` @ `2311821`

Durum: ⬜ Bekliyor · 🔄 Devam ediyor · ✅ Tamamlandı · ⏸️ Ertelendi

---

## ⏰ Hatırlatmalar

- [ ] **CI/CD ekle (ertelendi).** `.github/workflows/testbuild` dosyası uzantısız olduğu için GitHub Actions tarafından çalıştırılmıyor. Şimdilik bilerek dokunulmadı. Yapılacaklar: dosyayı `.github/workflows/ci.yml` olarak yeniden adlandır, `npm run lint` + `npx tsc -b` + `npm test` + `npm run build` adımlarını ekle, bundle boyutu bütçesi koy, `node-version`'ı 20'den 24'e çek (`.nvmrc` = 24). Deploy (CD) adımı ayrıca planlanacak. (ROADMAP: TD-1, Faz 0.3, Faz 1.3)
- [ ] **E2E testleri (ertelendi).** Playwright, Chromium indirmesi (~150 MB) gerektirdiği için ertelendi. Kapsam: landing → kayıt adımları, login → home, API mock'lu (ROADMAP Faz 1.2).
- [x] **Vitest 5'e yükseltildi.** Makinede zaten Homebrew ile kurulu Node 24.16 / npm 11.13 kullanıldı, yeni Node kurulmadı. npm 11'de arborist hatası yok. `vitest`/`@vitest/coverage-v8` 5.1.2. 2 critical dev açığı kapandı; kalan 4 moderate (`typescript-eslint` → `minimatch@11`, `vite-plugin-pwa` → `workbox-build` → `glob@11`) sadece `--force` ile kapanıyor, upstream güncellemesi bekleniyor.
- [ ] **matchSignature locale bağımlılığı — karar gerekli.** Aşağıdaki "Yeni bulgular" bölümüne bakın.
- [ ] **PWA'yı gerçek cihazda doğrula.** Uygulama içi tarayıcı service worker kaydını desteklemediği için SW çalışırken test edilemedi (ayrıntılar Faz 3 bölümünde). Android Chrome + iOS Safari kontrol listesi Faz 3'te.
- [ ] **API origin kararı (ROADMAP 3.9).** iOS'ta kurulu PWA'nın cookie deposu Safari'den ayrı ve API ayrı subdomain'de. Refresh cookie'si için `SameSite=None; Secure` gerekiyor, ITP yine de engelleyebilir. Önerilen çözüm `/api` aynı-origin proxy, backend/DevOps koordinasyonu gerektiriyor.
- [x] **Offline oturum kararı.** (b) seçildi ve uygulandı: salt-okunur "son görülen" modu. Bkz. "Faz 3b".
- [x] **Prettier formatlaması.** `e6b699a` olarak ayrı commit'te uygulandı; `.git-blame-ignore-revs` ile `git blame`'den hariç (`git config blame.ignoreRevsFile .git-blame-ignore-revs`).
- [ ] **CSP'yi zorunlu yap.** `Content-Security-Policy-Report-Only` deploy edildikten sonra gerçek cihazlarda konsol temizse `nginx/security-headers.conf`'ta header adını `Content-Security-Policy` yap. API origin'i değişirse `connect-src` de güncellenmeli. Bkz. Faz 5.
- [x] **Backend çökükken takılı kalan salt-okunur mod.** (a)+(b) uygulandı. Bkz. "Faz 4c".

---

## Faz 0 — Acil düzeltmeler

| #    | İş                                                               | Durum | Not                                                           |
| ---- | ---------------------------------------------------------------- | ----- | ------------------------------------------------------------- |
| 0.1  | nginx güvenlik header'ları (SEC-1, SEC-2)                        | ✅    | Gerçek nginx ile **test edilmedi** (yerelde nginx/docker yok) |
| 0.1b | `.dockerignore` (ek)                                             | ✅    | Plan dışı, ama Faz 0 kapsamında                               |
| 0.2  | Bağımlılık açıkları — `npm audit fix` (SEC-3)                    | ✅    | Prod: 0 açık. Dev: 7 moderate (aşağıya bakın)                 |
| 0.3  | CI workflow düzeltmesi (TD-1)                                    | ⏸️    | Ertelendi, yukarıdaki hatırlatmaya bakın                      |
| 0.4  | Lint hataları (TD-3)                                             | ✅    | 6 hata + 1 uyarı → 0                                          |
| 0.5  | Ölü kod ve asset temizliği (TD-4, TD-5; Faz 1.5'ten öne çekildi) | ✅    |                                                               |

**Faz 0 doğrulaması (2026-11-25):** `eslint .` ✅ · `tsc -b` ✅ · `vite build` ✅ · `npm audit --omit=dev` → 0 açık ✅ · Prod build'de `/auth/login` ve `/auth/register` tarayıcıda render ediliyor ✅ (backend yok, `/auth/refresh` 404 beklenen)

### Açık notlar

- **nginx deploy öncesi doğrulanmalı:** `docker compose build && docker compose up`, ardından `curl -I http://127.0.0.1:4008/` ile `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` ve `Permissions-Policy` header'larının hem `/` hem `/assets/*.js` yanıtlarında geldiği kontrol edilmeli.
- **Dev bağımlılık açıkları:** `minimatch` (moderate, `@typescript-eslint/*` üzerinden). Build çıktısına girmiyor. typescript-eslint güncellemesiyle Faz 1.4'te ele alınacak.
- **Bundle:** react-router 7.9 → 7.18 yükseltmesi JS'i 485 → 491 KB yaptı (+6 KB). Ölü kod zaten tree-shake ediliyordu, bu yüzden boyut kazancı yok. Asıl kazanç Faz 2'de.
- `nginx.conf.example` ölü kod listesinden çıkarıldı. ROADMAP 3.9'daki (aynı origin `/api` proxy) karar için referans olarak tutuluyor.
- `src/pages/auth/authDevNotes.md` güncel değil (`logoutAllApi`, `localStorage` gibi artık geçerli olmayan referanslar içeriyor). Faz 1.5'te güncellenecek ya da silinecek.

## Değişiklik Günlüğü

### 0.1 — nginx güvenlik header'ları

- `nginx.conf`: `server_name _` satırına eksik `;` eklendi. Bu yüzden `X-Content-Type-Options` hiç gönderilmiyordu.
- Header'lar `nginx/security-headers.conf` snippet'ine taşındı ve `add_header` kullanan her `location` bloğuna `include` edildi. Böylece asset'ler ve `index.html` da `X-Frame-Options` vb. alıyor.
- `always` eklendi (4xx/5xx yanıtlarda da header gelsin diye). Kullanımdan kalkan `X-XSS-Protection` kaldırıldı, `Permissions-Policy` eklendi.
- Uzun süreli cache regex'ine `.ttf` eklendi (font cache'lenmiyordu). `/health` için `add_header Content-Type` yerine `default_type` kullanıldı.
- `Dockerfile`: snippet'i `/etc/nginx/snippets/` altına kopyalayan satır eklendi.

### 0.1b — `.dockerignore`

- `COPY . .` yerel `node_modules`'ü (macOS binary'leri) `npm ci` çıktısının üzerine yazıyordu, olası `.env` dosyaları da image'a giriyordu. `node_modules`, `dist`, `.git`, `.env*`, `docs` hariç tutuldu.

### 0.2 — Bağımlılıklar

- `npm audit fix`: `react-router(-dom)` 7.9.6 → 7.18.7, `socket.io-parser` → 4.2.7, `ws` → 8.21.3, `engine.io-client` → 6.6.8. Sadece `package-lock.json` değişti.

### 0.4 — Lint

- `contexts/AuthContext.tsx` bölündü: context, tipler ve `useAuth` → yeni `contexts/useAuth.ts`. `AuthContext.tsx`'te sadece `AuthProvider` kaldı. 8 dosyadaki `useAuth` import'u güncellendi.
- `Chat.tsx`, `Profile.tsx`: kullanılmayan `catch (err)` değişkenleri kaldırıldı.
- `MultiSelectStep.tsx`: kullanılmayan `totalQuestions` prop'u ve dışarıda kullanılmayan `MULTI_SELECT_OPTIONS` export'u kaldırıldı (`Register.tsx`'teki prop geçişi de).
- `VerifyEmail.tsx`: `exhaustive-deps` uyarısı giderilirken bir hata da düzeltildi. Ref önceden istek _başarılı olduktan sonra_ set ediliyordu, bu yüzden StrictMode'un çift effect çalıştırması tek kullanımlık token ile iki istek gönderebiliyordu. Artık ref istekten önce set ediliyor. `refreshUser` ayrı bir effect'e taşındı; auth yüklenmesi doğrulamadan sonra bitse de kullanıcı yenileniyor.

### 0.5 — Ölü kod ve asset'ler

- Kod: `getStatistics` ve `Statistics*`/`InterestAreaStatistic`/`TestAnswerStatistic`/`TestQuestionStatistic` tipleri, `logoutAllApi`, `APP_STATE_LABELS` (ve `TODO`'su), `CAMPUS_LABELS`.
- Asset'ler (11): `public/vite.svg`, `public/images/Logo_legacy.png`, `public/images/imageGift.png`, `src/assets/{bg_hobby,frameP,modalbox,react,statisticBg,statisticNameBg,statisticPercentBg,statisticRankBg}.svg`.
- Bağımlılık: `@types/react-router-dom` (v5 tipleri; v7 kendi tiplerini içeriyor).
- Bilerek tutulanlar: `JoinedRoomEvent` (socket sözleşmesini belgeliyor), dosya içinde kullanılan ama export edilen tipler (`Session`, `ApiError` vb.), `emailTemplate/` (backend e-posta şablonu).

---

## Faz 1 — Güvenlik ağı ve tooling

| #   | İş                                                        | Durum | Not                                                         |
| --- | --------------------------------------------------------- | ----- | ----------------------------------------------------------- |
| 1.1 | Vitest + Testing Library, kritik mantık için unit testler | ✅    | 4 dosya, 27 test                                            |
| 1.2 | Playwright smoke e2e                                      | ⏸️    | Ertelendi (tarayıcı indirmesi), hatırlatmalara bakın        |
| 1.3 | CI adımları                                               | ⏸️    | CI hatırlatmasına bağlandı                                  |
| 1.4 | ESLint: type-aware + jsx-a11y                             | ✅    | 0 hata; 32 a11y uyarısı bilinçli olarak bırakıldı (Faz 4.3) |
| 1.5 | Ölü kod temizliği + `authDevNotes.md`                     | ✅    | Ölü kod Faz 0'da yapıldı; notlar dosyası silindi            |
| 1.6 | Node 22, healthcheck birleştirme                          | ✅    | CI'daki `node-version: 20` hatırlatmaya eklendi             |

**Faz 1 doğrulaması (2026-11-25):** `eslint .` → 0 hata / 32 uyarı ✅ · `tsc -b` ✅ · `vitest run` → 27/27 ✅ · `vite build` ✅ · `npm audit --omit=dev` → 0 açık ✅ · `npm audit` (dev) → 7 açık, hepsi vitest 3 zinciri (hatırlatmalara bakın)

**Coverage (hedeflenen modüller):** `apiFetch.ts` %93 · `AuthContext.tsx` %82 · `status.ts` %84 · `registration.ts` %100. Toplam %7; sayfa bileşenleri henüz test edilmiyor.

### Yeni bulgular

- **matchSignature tarayıcı diline bağlı (SEC-9'a ek, 🟠).** Hobi kodları `localeCompare` ile locale belirtilmeden sıralanıyor. Kodlar hem büyük hem küçük harf içeriyor (`I` = Dağcılık, `i` = Koleksiyonculuk). Aynı seçim Türkçe tarayıcıda `…IizZ`, İngilizce tarayıcıda `…iIzZ` sıralanıyor. Eski yorumun iddia ettiği karakter kodu sıralaması ise (`ABIZabiz`) ikisinden de farklı. Backend imzayı pozisyon bazlı karşılaştırıyorsa, Türkçe ve İngilizce tarayıcı kullanan iki kişinin eşleşme skoru bozulabilir. **Davranış değiştirilmedi**, çünkü mevcut kayıtlı imzaları etkiler. Backend'in imzayı nasıl karşılaştırdığı teyit edilmeli. Öneri: sabit sıralama (`a < b ? -1 : 1`, yani karakter kodu) ya da backend tarafında normalize etme.
- **README güncel değildi:** Docker portu `4006` yazıyordu, compose `4008` kullanıyor. Düzeltildi.

### Değişiklik Günlüğü

#### 1.1 — Unit testler

- `vitest@3`, `@vitest/coverage-v8`, `jsdom`, `@testing-library/{react,jest-dom,user-event}` eklendi. Vitest yapılandırması `vite.config.ts` içinde (jsdom, `src/test/setup.ts`, coverage). Script'ler: `test`, `test:watch`, `test:coverage`.
- `Register.tsx` içindeki saf fonksiyonlar (`generateMatchSignature`, `parseFullName`) davranış değişmeden `src/pages/auth/registration.ts`'e taşındı (ROADMAP 4.4'ün ilk adımı).
- Testler:
  - `api/apiFetch.test.ts`: token header, `skipAuth`/`skipRefresh`, 401 → refresh → retry, eşzamanlı 401'lerde tek refresh, refresh hatasında token temizleme, hata eşleme, JSON olmayan yanıtlar.
  - `contexts/AuthContext.test.tsx`: refresh cookie ile oturum geri yükleme, token yoksa/refresh başarısızsa çıkış, `/me` hatası, login, API hata verse de logout.
  - `api/status.test.ts`: tüm fazlar için `getNextPhaseInfo`.
  - `pages/auth/registration.test.ts`: imza birleştirme, doldurma, kırpma, girdiyi değiştirmeme; isim ayrıştırma.
- Mutasyon kontrolü: `apiFetch`'teki refresh dedupe geçici olarak bozulunca ilgili test kırıldı (sonra geri alındı).

#### 1.4 — ESLint

- `tseslint.configs.recommendedTypeChecked` (`projectService`), `jsx-a11y` recommended, `ecmaVersion: 'latest'`. Kök dizindeki `.js` config dosyaları için ayrı Node bloğu.
- `no-misused-promises`: JSX attribute'larında kapatıldı (React handler'ların dönüş değerini yok sayar).
- jsx-a11y kuralları `warn` seviyesinde (32 uyarı: tıklanabilir `div`/`span`'ler, `autoFocus`, modal backdrop'ları). Düzeltmek markup ve stil değişikliği gerektiriyor → Faz 4.3.
- Düzeltilen 47 tip hatası:
  - 21 floating promise: bilinçli fire-and-forget çağrılara `void` eklendi (`navigate`, effect içi fetch'ler).
  - `apiFetch.ts`'te `any` yerine `RefreshResponse`/`ApiError`/`Promise<T>`.
  - `src/vite-env.d.ts` ile `VITE_API_BASE_URL` tiplendi.
  - `NextPhaseInfo.nextPhase` gereksiz union'dan arındırıldı, `Countdown`'daki gereksiz cast kaldırıldı.
  - `Chat.handleSendMessage` gereksiz `async`'ten arındırıldı.
- `npm audit fix` (dev): `typescript-eslint` 8.74.0 → typescript-eslint/minimatch açıkları kapandı.

#### 1.5 / 1.6 — Doküman ve altyapı

- `src/pages/auth/authDevNotes.md` silindi. Aralık 2025 branch günlüğüydü ve yanlış bilgi içeriyordu. İçindeki hata kodu tablosu README'ye taşındı.
- README: test script'leri, Node 22, port 4008, kaldırılan `getStatistics` notu.
- `Dockerfile`: `node:20-slim` → `node:22-slim`. `.nvmrc` = 22.
- `docker-compose.yml` healthcheck'i Dockerfile ile birleştirildi: `wget -qO- http://localhost/health`.

---

## Faz 2 — Performans ve asset diyeti

| #   | İş                                      | Durum | Not                                                                                                                     |
| --- | --------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------- |
| 2.1 | Hero görseli (`Image.svg` 6.2 MB)       | ✅    | `hero.svg` 226 KB (gzip ile 168 KB). Vektör yollar ve doğal boyut (402×457) aynı; sadece gömülü PNG'ler 640px WebP oldu |
| 2.2 | `text_*.png` başlıkları                 | ✅    | WebP'ye çevrildi (~%50). Fontla gerçek metne çevirme ertelendi, tasarım onayı gerekiyor                                 |
| 2.3 | `fatihTerim`, `etkinlik4x5`             | ✅    | 2 MB → 84 KB, 2 MB → 182 KB                                                                                             |
| 2.4 | Görsel pipeline'ı                       | ✅    | `npm run assets`: `design/` → `public/`                                                                                 |
| 2.5 | Route bazlı code splitting              | ✅    | Landing dışındaki tüm sayfalar lazy                                                                                     |
| 2.6 | `react-markdown` kaldırıldı             | ✅    | Markdown build-time'da HTML'e derleniyor                                                                                |
| 2.7 | `<img>` boyutları, font woff2 + preload | ✅    |                                                                                                                         |
| 2.8 | Tailwind kararı                         | ✅    | Kalıyor. ROADMAP PERF-9 bulgusu yanlıştı, düzeltildi                                                                    |
| 2.9 | Lighthouse CI                           | ⏸️    | CI hatırlatmasına bağlı                                                                                                 |

### Ölçümler (önce → sonra)

| Metrik                          | Faz 1 sonu            | Faz 2 sonu                                          |
| ------------------------------- | --------------------- | --------------------------------------------------- |
| Ana JS chunk                    | 491 KB (155 KB gzip)  | **261 KB (84 KB gzip)**                             |
| Ana CSS                         | 72 KB (11 KB gzip)    | **24 KB (5.6 KB gzip)**, kalanı sayfa chunk'larında |
| Landing ilk yükleme (aktarılan) | **5.2 MB** (11 istek) | **286 KB** (7 istek)                                |
| `public/` görselleri            | 12 MB                 | 1.3 MB                                              |
| Chat chunk (socket.io dahil)    | ana bundle'da         | ayrı, 51 KB (16 KB gzip)                            |

Hedef "ilk JS ≤80 KB gzip" 4 KB farkla tutmadı. Kalan ana chunk büyük ölçüde React, ReactDOM ve React Router. Daha fazla küçültme için Landing'in de lazy olması gerekir; bu da LCP'yi geciktirir, değmez.

**Faz 2 doğrulaması (2026-11-25):** `eslint .` → 0 hata / 32 uyarı ✅ · `tsc -b` ✅ · `vitest run` → 27/27 ✅ · `vite build` ✅ · `npm audit --omit=dev` → 0 ✅

**Görsel karşılaştırma:** Önceki commit (`18fa969`) ile yeni build yan yana servis edilip karşılaştırıldı.

- Hero SVG ve örnek metin/fotoğraf görselleri: orijinal ve WebP aynı ölçekte görsel olarak ayırt edilemiyor ✅
- Landing üst kısmı: birebir aynı ✅
- Showcase markdown çıktısı: DOM karşılaştırması birebir aynı (sadece render'ı etkilemeyen etiketler arası boşluklar farklı) ✅
- KVKK modalı: aynı etiket seti, e-posta autolink'lenmiyor ✅
- **Kontrol edilemeyenler:** Giriş gerektiren sayfalar (Home, Profile, MatchProfile, DiscoveryQuestions, Chat) backend olmadan açılamadığı için görsel olarak kontrol edilmedi. Bu sayfalarda sadece görsel uzantıları ve `width/height` değişti, değerler doğal boyutla aynı. Yine de backend'li ortamda bir göz atılmalı.

### Değişiklik Günlüğü

#### 2.1–2.4 — Asset'ler

- Orijinaller `design/` altına taşındı (`git mv`; kaynak olarak duruyor, Docker context'ine girmiyor). `metadata.png` (OG görseli, bazı tarayıcılar ve crawler'lar WebP desteklemiyor) ve favicon'lar `public/`'te kaldı.
- `scripts/optimize-assets.mjs` (`npm run assets`, sharp + wawoff2):
  - PNG → WebP (q82, alpha q90). **Piksel boyutları korunuyor**, böylece CSS ile boyutlanmamış görsellerde bile layout değişmiyor.
  - SVG içindeki gömülü PNG'ler → 640px WebP.
  - TTF → WOFF2.
  - Çıktılar commit'leniyor, Docker build script'i çalıştırmıyor.
- Dosya adları değişti (`.png` → `.webp`, `Image.svg` → `hero.svg`). Eski URL'leri 1 yıllık `immutable` cache'te tutan tarayıcılar yeni dosyaları alacak.
- `nginx.conf`: 1 yıllık `immutable` cache artık sadece hash'li `/assets/` için. `public/` dosyaları için `max-age=604800, stale-while-revalidate=86400` (hash'siz bir dosya değişirse bir haftada yayılır).
- `.dockerignore`: `design`, `scripts` eklendi.

#### 2.5 — Code splitting

- `App.tsx`: Landing hariç tüm sayfalar `React.lazy`, `Suspense` fallback'i `PageLoader`.
- Yeni `components/PageLoader.tsx`: `App.tsx` (`PublicOnlyRoute`) ve `ProtectedRoute`'taki birebir kopya loading blokları buna taşındı (CC-3'ün bir kısmı). `role="status"` eklendi.

#### 2.6 — Markdown

- `vite.config.ts`'e `markdown-to-html` plugin'i eklendi: `.md` import'ları build-time'da `marked` (dev dependency) ile HTML string'e derleniyor. `gfm: false` ile eski `react-markdown` (CommonMark) çıktısıyla eşdeğer kalıyor.
- Yeni `components/Showcase.tsx`: Landing ve Home'daki birebir kopya 3 bölüm (CC-2) birleştirildi. Başlık görselleri `loading="lazy"`.
- `CredentialsStep`: KVKK içeriği aynı yolla render ediliyor. `react-markdown` (76 paket) kaldırıldı.

#### 2.7 — Görseller ve font

- Tüm `/images/` görsellerine doğal boyutlarıyla `width`/`height` eklendi (Countdown faz görseli ve MatchProfile kampüs görseli için veri map'leri). Logo ve hero dışındakilere `decoding="async"`, footer'a `loading="lazy"` eklendi. Hero'ya `fetchPriority="high"` verildi.
- Font: `blackhood.woff2` (13 KB, önceden 32 KB TTF) ve `index.html`'de `<link rel="preload">`.

---

## Faz 3 — PWA

| #    | İş                                | Durum | Not                                                                                                                                           |
| ---- | --------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 3.1  | `vite-plugin-pwa` + manifest      | ✅    | `id`, `start_url`, `scope`, `lang: tr`, marka rengi, maskable ikon. Screenshot'lar eklenmedi                                                  |
| 3.2  | Workbox cache stratejileri        | ✅    | ROADMAP §3.2 tablosuyla aynı                                                                                                                  |
| 3.3  | nginx: SW ve manifest `no-cache`  | ✅    | Gerçek nginx ile test edilmedi (Faz 0 notu geçerli)                                                                                           |
| 3.4  | Güncelleme bildirimi              | ✅    | `registerType: 'prompt'` + saatlik kontrol                                                                                                    |
| 3.5  | Offline UX                        | 🟡    | Global çevrimdışı banner ✅, son `status` cache'den ✅. Chat zaten "Bağlantı yok" gösteriyor. Offline oturum sınırı var, yeni bulgulara bakın |
| 3.6  | iOS meta                          | 🟡    | Meta tag'ler ✅. Splash ekranları, `100dvh` ve safe-area cihaz testi olmadan riskli olduğu için ertelendi                                     |
| 3.7  | Kurulum yönlendirmesi             | ✅    | Home'da, bir kez gösteriliyor, kapatılınca hatırlanıyor                                                                                       |
| 3.8  | Logout'ta kişisel cache temizliği | ✅    | Login, register, logout, hesap silme ve sunucunun oturumu sonlandırmasında                                                                    |
| 3.9  | API aynı-origin kararı            | ⏸️    | Hatırlatmalara bakın                                                                                                                          |
| 3.10 | Doğrulama                         | 🟡    | Unit testler ve üretilen `sw.js`'in statik incelemesi ✅. Gerçek tarayıcıda SW testi yapılamadı                                               |

**Faz 3 doğrulaması (2026-11-25):** `eslint .` → 0 hata / 32 uyarı ✅ · `tsc -b` ✅ · `vitest run` → **39/39** ✅ · `vite build` → precache 30 dosya, 471 KiB (ham) ✅ · `npm audit --omit=dev` → 0 ✅

**Neler doğrulanmadı ve neden:**

- Uygulama içi tarayıcı (Claude desktop) `navigator.serviceWorker.register('/sw.js')` çağrısını "An unknown error occurred when fetching the script" ile reddediyor. Aynı dosya `fetch` ve `curl` ile 200 dönüyor (`text/javascript`, sözdizimi geçerli), yani sorun bu tarayıcının SW desteğinde. Makinede Chrome yok, Playwright tarayıcısı da kurulmadı.
- Bunun yerine üretilen `sw.js` incelendi:
  - 3 runtime route doğru serileştirilmiş (sabitler satır içine gömülmüş, dış değişken bağımlılığı yok).
  - `index.html` precache'te, `/health` navigation fallback'inden hariç.
  - `SKIP_WAITING` mesaj handler'ı ve `cleanupOutdatedCaches` var.
  - Manifest `/manifest.webmanifest` olarak üretilip `index.html`'e eklendi.

**Cihaz kontrol listesi (deploy öncesi):**

1. Android Chrome: "Uygulamayı yükle" çıkıyor mu, maskable ikon kırpılmadan görünüyor mu, standalone açılıyor mu?
2. DevTools → Application: SW `activated`, `workbox-precache-*` 30 kayıt, manifest hatasız.
3. Uygulama açıkken uçak modu: sayfalar arası geçiş ve landing çalışıyor mu, çevrimdışı banner görünüyor mu?
4. Yeni deploy sonrası açık sekmede "Yeni sürüm hazır" bildirimi çıkıyor mu, "Yenile" yeni sürümü yüklüyor mu?
5. iOS Safari: "Ana Ekrana Ekle" ipucu, standalone açılış, status bar rengi, kurulu uygulamada giriş yapılabiliyor mu (cookie)?
6. Logout sonrası DevTools'ta `api-personal-v1` cache'inin silindiği.

### Yeni bulgular

- **Offline oturum sınırı (🟠, karar gerekli).** Access token bellekte (SEC tasarımı gereği). Kurulu uygulama çevrimdışıyken soğuk başlatılırsa `initAuth` refresh yapamıyor ve kullanıcı landing'e yönleniyor. Bu yüzden `api-personal-v1` cache'i sadece uygulama açıkken bağlantı koparsa işe yarıyor. Seçenekler:
  - (a) Mevcut haliyle kabul et.
  - (b) Son `user` bilgisini (token değil) saklayıp offline'da salt-okunur "son görülen" modu aç.
  - (c) Refresh hatası network kaynaklıysa oturumu düşürme.

  (c) en ucuzu, ama `AuthContext`'te "offline ama oturum açık" durumu tasarlamak gerekiyor.

- Güncelleme bildirimi ile kurulum ipucu aynı anda çıkarsa ekranın altında üst üste biniyor. Nadir bir durum; düzeltmesi tek bir toast kuyruğu (Faz 4.3 ortak UI ile birlikte).

### Değişiklik Günlüğü

- **Bağımlılıklar:** `vite-plugin-pwa@2`, `workbox-window` (dev).
- **`vite.config.ts`:**
  - `VitePWA`: `registerType: 'prompt'`, `injectRegister: false`, `includeManifestIcons: false`.
  - Precache sadece `js,css,html,woff2`. Görseller ilk görüntülemede runtime cache'e giriyor. İlk denemede 903 KiB'tı, ikon ve görseller çıkarılınca 471 KiB oldu.
- **`src/pwa/cacheNames.ts`:** Cache adları SW config ve uygulama arasında paylaşılıyor.
- **`scripts/optimize-assets.mjs`:** `public/pwa-maskable-512x512.png` üretiliyor (ikon %60, `#1e351f` zemin).
- **`index.html`:**
  - Eski `/favicon/site.webmanifest` kaldırıldı (dosya silindi).
  - `theme-color` `#ffffff` yerine `#1e351f`.
  - `mobile-web-app-capable`, `apple-mobile-web-app-*` meta'ları eklendi (status bar `black`; `black-translucent` safe-area padding gerektirirdi).
- **`nginx.conf`:**
  - `location = /sw.js` ve `location = /manifest.webmanifest`: `no-cache` + güvenlik header'ları.
  - Manifest için `application/manifest+json`.
- **UI:**
  - `pwa/UpdatePrompt.tsx`: yeni sürüm bildirimi, saatlik `registration.update()`.
  - `pwa/OfflineBanner.tsx` + `hooks/useOnlineStatus.ts` (`useSyncExternalStore`).
  - `pwa/InstallPrompt.tsx`: Chromium `beforeinstallprompt` + iOS Safari ipucu, kapatma `localStorage`'da.
  - Stiller `pwa/pwa.css`'te.
- **Cache temizliği:** `pwa/clearPersonalCache.ts`. `AuthContext` (login, register, logout, deleteAccount) ve `apiFetch`'te sunucu refresh'i reddedince çağrılıyor. Network hatasında cache korunuyor.
- **Testler:** +12 test (39 toplam):
  - `clearPersonalCache`
  - `useOnlineStatus`
  - `UpdatePrompt` (virtual modül mock'lu)
  - `InstallPrompt` (olay, kurulum, kapatmanın hatırlanması, standalone)
  - `AuthContext` ve `apiFetch`'te cache temizleme davranışı (offline'da temizlememe dahil)
- **README:** PWA bölümü ve `npm run assets` script'i eklendi.

---

## Faz 3b — Offline salt-okunur "son görülen" modu

**Karar:** Seçenek (b). Kurulu uygulama çevrimdışıyken açılırsa kullanıcı landing'e düşmüyor. Son bilinen kullanıcı ve cache'teki veriler salt-okunur olarak gösteriliyor.

**Backend değişikliği gerekmedi, issue açılmadı.**

- Mod tamamen istemci tarafında çalışıyor.
- Tek olası backend bağımlılığı, kişisel yanıtlarda `Vary: Authorization` header'ıydı (çevrimdışı istekler token taşımadığı için cache eşleşmesi kaçardı). Bu, istemcide `ignoreVary: true` ile giderildi.
- Workbox `Cache-Control`'e bakmadığı için backend'in cache header'ları da etkilemiyor.

### Nasıl çalışıyor

1. Her başarılı `/me` yanıtında (login, register, oturum geri yükleme, `refreshUser`) kullanıcı profili `localStorage`'a yazılıyor (`offline_user_snapshot_v1`). Sadece `User` (id, e-posta, doğrulama durumu, katılımcı bilgisi) yazılıyor, **token asla yazılmıyor**.
2. Açılışta `resolveSession()`:
   - Refresh veya `/me` başarılı → normal oturum.
   - Sunucu reddederse (`ApiException`) → token, snapshot ve kişisel cache silinip çıkış.
   - Ağ hatası (`TypeError`) ve snapshot varsa → `isOfflineSession: true` ile salt-okunur oturum.
   - Ağ hatası ve snapshot yoksa → çıkış.
3. `refreshAccess()` artık ağ hatasını yeniden fırlatıyor (önceden her hatada `null` dönüyordu, "çevrimdışı" ile "çıkış yapılmış" ayırt edilemiyordu).
4. Salt-okunur modda istekler token'sız gidiyor. Ağ olmadığı için service worker `api-personal-v1` / `api-status-v1` cache'inden yanıt veriyor.
5. `online` olayı gelince `resolveSession()` tekrar çalışıyor ve normal oturuma (ya da sunucu reddederse çıkışa) geçiliyor.

### Salt-okunur modda kapatılanlar (çevrimdışıyken genel olarak)

- **Profile:** hesap silme linki gizleniyor.
- **Keşif Soruları:** "Yeni Soru Sor" gizleniyor, "Cevapla" ve "Gönder" devre dışı.
- **Home:** doğrulama e-postası butonu devre dışı.
- **Chat:** offline oturumda socket hiç kurulmuyor (token yok). Cache'teki mesaj geçmişi gösteriliyor, giriş alanı zaten bağlantı olmadan devre dışı.
- **Banner metni:** "Son görülen bilgiler gösteriliyor; değişiklik yapmak için bağlantı gerekiyor."

### Gizlilik notu

Snapshot, kişisel veriyi (ad, soyad, bölüm, e-posta) cihazda kalıcı olarak tutuyor. Şu durumlarda siliniyor: logout, hesap silme, sunucunun refresh'i reddetmesi (hem `AuthContext` hem `apiFetch` içinde), `/me`'nin reddedilmesi. KVKK metninde "cihazda yerel olarak saklanan veriler" ifadesinin olup olmadığına bakılmalı; gerekirse bir cümle eklenmeli (hukuki/içerik kararı).

### Doğrulama

`eslint .` → 0 hata ✅ · `tsc -b` ✅ · `vitest run` → **51/51** ✅ (+12) · `vite build` ✅ (`sw.js`'te `matchOptions:{ignoreVary:!0}` görüldü).

Uygulama içi tarayıcı service worker desteklemediği için uçtan uca offline akışı **cihazda test edilmedi**. Cihaz kontrol listesine madde eklendi:

7. Kurulu uygulamada giriş yap, Eşleşme ve Keşif Soruları sayfalarını aç, uygulamayı kapat. Uçak modunda yeniden aç → Home açılmalı (landing değil), eşleşme ve sorular cache'ten görünmeli, yazma aksiyonları kapalı olmalı. Bağlantıyı aç → banner kaybolmalı, aksiyonlar açılmalı.

### Değişiklik Günlüğü

- **Yeni:** `src/pwa/userSnapshot.ts` (save/load/clear, bozuk veriye karşı doğrulama).
- **`api/auth.ts`:** `refreshAccess` → `ApiException` için `null`, diğer hatalar için rethrow.
- **`api/apiFetch.ts`:** sunucu refresh'i reddedince snapshot da siliniyor.
- **`contexts/AuthContext.tsx`:**
  - `resolveSession()` saf async fonksiyon (state döndürüyor). Effect'lerde `.then(setState)` kullanılıyor (React Compiler lint uyumlu).
  - Ortak `clearLocalSession()`.
  - `online` dinleyicisi sadece offline oturumdayken aktif.
- **`contexts/useAuth.ts`:** `AuthState.isOfflineSession` eklendi.
- **Sayfalar:** Profile, Home, DiscoveryQuestions (`useOnlineStatus` ile), Chat (`isOfflineSession` ile).
- **`vite.config.ts`:** kişisel cache'e `matchOptions: { ignoreVary: true }`.
- **Testler:**
  - `pwa/userSnapshot.test.ts`
  - `api/auth.test.ts` (refresh: başarı, red, ağ hatası)
  - `AuthContext.test.tsx`'e +7 senaryo: snapshot yazma, offline soğuk başlatma (snapshot var/yok), sunucu reddinde ve `/me` reddinde temizlik, bağlantı gelince çıkış, logout'ta temizlik. Login testi "cache login'den önce temizleniyor" sıralamasını doğrulayacak şekilde güncellendi.

### Faz 3b incelemesi (2026-11-25)

`2650f0b` incelendi ve doğrulandı: `eslint` 0 hata · `tsc` ✅ · 51/51 test ✅ · build ✅ (`sw.js`'te `ignoreVary` var) · prod audit 0. Tek bir kenar durum bulundu ve Faz 4a'da (4.1) düzeltildi: açılışta backend 5xx/429 dönerse bu da "oturum reddedildi" sayılıyor, snapshot ve kişisel cache siliniyordu.

---

## Faz 4 — Mimari ve clean code refactor

İki parçada ilerleniyor. **4a** (bu bölüm): görsel kontrol gerektirmeyen güvenlik ve mimari işleri. **4b**: görsel etkisi olanlar (4.3 ortak Modal/a11y, 4.6 Chat CSS, 4.7 scroll), veri katmanı (4.2), Register bölme (4.4), Prettier (4.10).

| #    | İş                                        | Durum | Not                                                                                                                         |
| ---- | ----------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------- |
| 4.1  | Tek refresh, oturum sinyali, socket token | ✅    | SEC-5, SEC-6, SEC-7 kapandı                                                                                                 |
| 4.2  | Veri katmanı (status tekrarları)          | ✅    | 4b'de, aşağıya bakın                                                                                                        |
| 4.3  | Ortak erişilebilir Modal, a11y uyarıları  | ✅    | 4b'de, aşağıya bakın                                                                                                        |
| 4.4  | Register'ı bölme                          | 🟡    | Saf fonksiyonlar (Faz 1) ve soru verisi (4b) ayrıldı. Wizard hook'u yapılmadı, getirisi düşük                               |
| 4.5  | Merkezi hata mesajları                    | ✅    | CC-6                                                                                                                        |
| 4.6  | Chat boyut senkronu, sayfalama            | 🟡    | Boyut senkronu ✅ (4b). Sayfalama yapılmadı: "daha fazla yükle" için backend'in `offset` davranışı ve UI tasarımı gerekiyor |
| 4.7  | Scroll hack'leri                          | ⏸️    | Ertelendi: mobil adres çubuğu sorununu hedefliyor, gerçek mobil cihaz olmadan doğrulanamaz                                  |
| 4.8  | İçerik/konfigürasyon                      | ✅    | CC-9                                                                                                                        |
| 4.9  | `FramedInput` autoComplete                | ✅    | SEC-10                                                                                                                      |
| 4.10 | Prettier                                  | 🟡    | Yapılandırma ✅ (4b). Formatlama ayrı commit olarak bekliyor (hatırlatmalara bakın)                                         |

**Faz 4a doğrulaması (2026-11-25):** `eslint .` → 0 hata / 31 uyarı (bir `autoFocus` uyarısı kalktı) ✅ · `tsc -b` ✅ · `vitest run` → **76/76** (+25) ✅ · `vite build` ✅ · `npm audit --omit=dev` → 0 ✅ · Prod build'de login (`autocomplete` değerleri ve görünüm) ve landing duyuru modalı kontrol edildi ✅

### Değişiklik Günlüğü

#### 4.1 — Auth katmanı

- **Tek refresh (SEC-5):** `apiFetch.ts`'te `refreshSession()` var. Eşzamanlı çağrılar tek isteği paylaşıyor (`??=` + `finally`).
  - Sunucu reddederse `false` döner. Ağ hatası ve geçici sunucu hatalarında (5xx/429) hata fırlatır.
  - `auth.ts`'teki `refreshAccess()` artık bunun ince bir sarmalayıcısı; ikinci (dedupe'suz) implementasyon kalktı.
- **`isSessionRejection(error)`:** 4xx (429 hariç) = oturum bitti; 5xx/429 = geçici.
  - `AuthContext.resolveSession` geçici hatalarda token'ı bırakıyor ama snapshot ve kişisel cache'i **silmiyor**. Refresh cookie hâlâ geçerli olabilir.
  - `apiFetch`'in 401 → refresh yolunda da 5xx artık cache silmiyor.
- **Oturum düştü sinyali (SEC-6):** `onSessionExpired(listener)`. Bir istek sırasında sunucu refresh'i reddedince token, snapshot ve cache temizleniyor, listener'lar çağrılıyor. `AuthProvider` bununla `SIGNED_OUT`'a geçiyor ve korumalı sayfalar landing'e yönleniyor. Önceden state "giriş yapılmış" olarak kalıyordu.
- **Socket (SEC-7):**
  - `auth` artık callback; her bağlantı denemesinde güncel token okunuyor.
  - Sunucu handshake'i reddederse (`socket.active === false`) bir kez `refreshSession()` deneyip `socket.connect()`. Üst üste ikinci ret UI'ın `connect_error` handler'ına bırakılıyor.
  - Transport hataları socket.io'nun kendi yeniden denemesine bırakılıyor.
- **Testler:**
  - `apiFetch.test.ts` +9: listener, 5xx'te cache korunması, `refreshSession`, `isSessionRejection`.
  - `auth.test.ts` yeniden yazıldı (`refreshSession` mock'lu), +1 test (5xx).
  - `AuthContext.test.tsx` +2: açılışta 5xx'te verilerin korunması, uzaktan oturum düşmesi.
  - Yeni `chat.test.ts` (4): token yokken hata, her denemede güncel token, ret sonrası tek refresh, transport hatasında refresh yok.

#### 4.5 — Hata mesajları

- Yeni `src/api/errorMessages.ts`:
  - `describeApiError(err, byCode)`: sayfaya özel kod metinleri, `VALIDATION_ERROR` detayları, backend mesajı, genel fallback.
  - `getEmailTokenProblem(err)`: `'used' | 'expired' | 'unauthorized'`. Mesaj metni eşleştirmesi (`'Token used'`, `expired`/`invalid`) artık **sadece burada**; backend kod gönderince değişecek tek yer.
- Login, ForgotPassword, VerifyEmail, ResetPassword ve Register bu fonksiyonları kullanıyor. Sayfa metinleri birebir korundu.
  - `EMAIL_IN_USE` alt mesajı olduğu için Register'da özel durum olarak kaldı.
  - Küçük davranış farkı: VerifyEmail artık `VALIDATION_ERROR` detaylarını da gösteriyor (önceden backend mesajını gösteriyordu).
- `errorMessages.test.ts` (9 test).

#### 4.8 — İçerik/konfigürasyon

- Yeni `src/config/event.ts`: `EVENT_ANNOUNCEMENT` (görsel, X linki, storage key) ve `CHAT_NOTICE` (başlık, paragraflar, storage key).
- `AnnouncementModal`, `ChatAnnouncementModal` ve `Chat` buradan okuyor.
- İçerik düzeltmeleri:
  - "veHediyenizi" yazım hatası "ve hediyenizi" yapıldı.
  - Duyuru görselinin `alt`'ı "Modal frame" yerine "Etkinlik duyurusu" oldu.

#### 4.9 — FramedInput

- Props artık `InputHTMLAttributes`'tan türüyor ve `<input>`'a aktarılıyor (`autoComplete`, `inputMode`, `aria-*` vb.). `className` wrapper'da kalıyor.
- `autoComplete` değerleri:
  - Login: `email`, `current-password`
  - Kayıt: `email`, `new-password`, `name`
  - Şifre unuttum: `email`
  - Şifre sıfırlama: `new-password` ×2

---

## Faz 4b — Görsel etkili refactor

**Doğrulama yöntemi:** Giriş gerektiren sayfaları görebilmek için scratchpad'de geçici bir **mock backend** kuruldu (Node `http`, repo'ya girmedi). `/auth/refresh`, `/me`, `/status`, `/match`, `/questions*` ve `/chat/messages` için sabit veri dönüyor. Değişikliklerden **önce** ve **sonra** build'ler aynı origin'de servis edilip şu ekranlar karşılaştırıldı:

- Home
- Match profili
- Profil (kayıt fazında hesap silme linki ve modalı dahil)
- Keşif Soruları ve soru modalı
- Chat ve uyarı modalı
- Etkinlik duyuru modalı
- Landing

Hepsi görsel olarak aynı. Fark olarak sadece klavye odağı artık görünür bir çerçeveyle gösteriliyor.

**Faz 4b doğrulaması (2026-11-25):** `eslint .` → **0 hata / 0 uyarı** (jsx-a11y tekrar `error` seviyesinde) ✅ · `tsc -b` ✅ · `vitest run` → **83/83** (+7) ✅ · `vite build` ✅ · `npm audit --omit=dev` → 0 ✅

| #    | İş                                         | Durum                      |
| ---- | ------------------------------------------ | -------------------------- |
| 4.2  | `/status` istek tekrarları                 | ✅                         |
| 4.3  | Erişilebilir modallar, 31 a11y uyarısı → 0 | ✅                         |
| 4.4  | Register soru verisi ayrıldı               | ✅ (wizard hook yapılmadı) |
| 4.6  | Chat buton senkronu CSS'e taşındı          | ✅ (sayfalama yapılmadı)   |
| 4.7  | Scroll hack'leri                           | ⏸️                         |
| 4.10 | Prettier yapılandırması                    | ✅ (formatlama bekliyor)   |

### Yeni bulgular

- **Backend çökükken takılı kalan salt-okunur mod (🟡, karar gerekli).** Mock backend kapatıldığında, snapshot'ı olan bir kullanıcı (Faz 3b davranışı gereği) salt-okunur Home'a düştü. Ancak cihaz çevrimiçi olduğu için çevrimdışı bandı görünmüyor ve `online` olayı hiç gelmiyor, yani sayfa yenilenene kadar mod sürüyor. Seçenekler:
  - (a) `isOfflineSession` iken `navigator.onLine` true ise periyodik (ör. 30 sn) `resolveSession` denemesi.
  - (b) Banner'ı `isOfflineSession`'a da bağlayıp "Sunucuya ulaşılamıyor" demek.

  İkisi birlikte en iyisi.

- **Ekran görüntüsü notu:** `decoding="async"` olan ekranın üst kısmındaki başlık görselleri, uygulama içi tarayıcıda ilk karede bazen boş yakalandı (sonraki karede tamam). Bu tarayıcı panosunun çizim gecikmesi gibi görünüyor ve gerçek cihazda gözlenmedi. Cihaz kontrolünde başlık görsellerinde "pop-in" olup olmadığına bakılmalı.

### Değişiklik Günlüğü

#### 4.2 — `/status`

- `getStatus()`: eşzamanlı çağrılar tek isteği paylaşıyor, sonuç 30 sn yeniden kullanılıyor. Hatalar cache'lenmiyor.
- `status` alanı olmayan yanıtlarda açık bir hata fırlatılıyor (mock'suz preview'da Countdown `undefined` ile çöküyordu).
- `resetStatusCache()` test yardımcısı eklendi.
- Home sayfasında Home + Countdown artık tek istek atıyor.
- Testler +4: paylaşım, 30 sn sonra yeniden istek, hatanın cache'lenmemesi, geçersiz yanıt.

#### 4.3 — Erişilebilirlik

- **Yeni `hooks/useModalBehavior.ts`:**
  - Esc ile kapatma.
  - Açılınca odak ilk odaklanabilir öğeye geçiyor, Tab/Shift+Tab modal içinde dönüyor.
  - Kapanınca odak açan öğeye geri dönüyor.
  - Arka plan scroll'u kilitleniyor.
  - `closeOnBackdropClick` yardımcısı, container'daki `stopPropagation` hilelerinin yerini aldı.
- **4 modala uygulandı** (`Modal`, `AnnouncementModal`, `ChatAnnouncementModal`, Keşif Soruları modalı): `role="dialog"`, `aria-modal`, `aria-labelledby`/`aria-label`, `tabIndex=-1`, backdrop'ta `role="presentation"`.
  - Keşif Soruları modalı gönderim sırasında Esc veya backdrop ile kapanmıyor.
  - Duyuru modalı artık da scroll'u kilitliyor.
- **Tıklanabilir öğeler `button`'a çevrildi:**
  - Landing ve Home "Aşağı Kaydır" göstergeleri (ok işareti `aria-hidden`).
  - Profil'deki "hesabını silebilirsin" linki.
  - Keşif Soruları seçenekleri: `aria-pressed`. Buton içinde `<p>` geçersiz olduğu için `<span>` kullanıldı; `button.discovery-question-option` için `display:block; width:100%; text-align:left`.
  - Duyuru posteri `window.open` yerine gerçek bir `<a target="_blank" rel="noopener noreferrer">` oldu.
- **Klavye desteği:**
  - `FramedCheckbox`: `tabIndex`, Enter/Space (`utils/a11y.ts` → `onActivationKey`).
  - `MultiSelectStep`: sonsuz kaydırma için 27 kopya var. Sadece başlangıç kopyası (`START_COPY_INDEX`) tab ile erişilebilir; diğerleri `aria-hidden` + `tabIndex=-1` (aksi halde 1350 tab durağı olurdu).
- **Diğer:**
  - Keşif Soruları'nda `label` → `htmlFor`.
  - ForgotPassword ve ResetPassword'deki `autoFocus` gerekçeli `eslint-disable` ile bırakıldı (tek amaçlı sayfa).
- **ESLint:** jsx-a11y kurallarındaki geçici `warn` override'ı kaldırıldı; yeni a11y sorunları artık hata.
- **Testler:** `Modal.test.tsx` (3): etiketli dialog, odak alma ve geri verme, scroll kilidi, Tab döngüsü, backdrop ile içeriye tıklama ayrımı.

#### 4.4 — Register

- Yeni `pages/auth/registrationQuestions.ts`: `QUESTIONS`, `MULTI_SELECT_OPTIONS`, `MULTI_SELECT_COUNT = 5`. Seçenek sırası ve kodları imzaya girdiği için backend ile senkron kalması gerektiği notu dosyada.
- `Array(10)` yerine `QUESTIONS.length`, `5`'ler yerine `MULTI_SELECT_COUNT`. `Register.tsx` 474 → 337 satır.

#### 4.6 — Chat

- Butonu textarea'ya eşitleyen üç effect, `!important` inline stiller ve çift `requestAnimationFrame` kaldırıldı.
- Yerine tek bir `useLayoutEffect` geldi: textarea'yı 3 satıra kadar büyütüyor, yüksekliğini `--chat-input-height` CSS değişkeniyle butona veriyor (`Chat.css`: `width/height: var(--chat-input-height, 2.5rem)`). Pencere yeniden boyutlanınca da çalışıyor.
- Hesaba border da katılıyor. Önceden boşken 50px olan kutu yazmaya başlayınca 48px'e düşüyordu; artık 50px'te kalıyor.
- Ölçüm (mock ile): boşken 50×50, 4 satırda textarea 96px (3 satır sınırı, kaydırma çubuğu açık), buton 96×96. Eski davranışla aynı.

#### 4.10 — Prettier

- `prettier@3`, `.prettierrc.json` (singleQuote, semi, printWidth 110, trailingComma es5, lf), `.prettierignore` (design, public, içerik markdown'ları vb.).
- Script'ler: `format`, `format:check`. Formatlama **çalıştırılmadı** (hatırlatmalara bakın).

---

## Faz 4c — Salt-okunur modun sunucu kesintisinden kurtulması

**Sorun (Faz 4b'de mock ile bulundu):** Cihaz çevrimiçiyken backend'e ulaşılamazsa `resolveSession` bunu ağ hatası sayıp salt-okunur moda geçiyor. Ama `online` olayı hiç gelmediği için mod sayfa yenilenene kadar sürüyordu, çevrimdışı bandı da görünmüyordu (`navigator.onLine === true`).

**Karar:** (a) ve (b) birlikte uygulandı.

**Doğrulama (2026-11-25):** `eslint .` → 0 hata / 0 uyarı ✅ · `tsc -b` ✅ · `vitest run` → **88/88** (+5) ✅ · Mock backend ile uçtan uca senaryo ✅:

1. Giriş yapıldı, snapshot yazıldı.
2. Mock kapatıldı, sayfa yenilendi → Home, "Sunucuya şu anda ulaşılamıyor…" bandıyla salt-okunur açıldı.
3. Mock tekrar açıldı → en geç 30 sn içinde bant kayboldu ve Home'un eşleşme bölümü **sayfa yenilemeden** geldi.

### Değişiklik Günlüğü

- **`contexts/AuthContext.tsx`:**
  - Salt-okunur moddayken, `online` olayına ek olarak `OFFLINE_SESSION_RETRY_MS` (30 sn) aralıkla ve sadece `navigator.onLine` true iken `resolveSession()` yeniden deneniyor.
  - Üst üste binen denemeler `inFlight` bayrağıyla engelleniyor.
  - Interval ve dinleyici, mod bitince temizleniyor.
- **`App.tsx`:** `Suspense` artık `key={isOfflineSession ? 'last-seen' : 'live'}` alıyor. Mod bitince sayfalar bir kez yeniden mount ediliyor ve sunucu yokken başarısız olan istekler (ör. `/status`) tekrarlanıyor. Bu yapılmadan oturum düzeliyor ama sayfa eksik kalıyordu (mock ile görüldü).
- **`pwa/OfflineBanner.tsx`:** Bant artık salt-okunur modda da görünüyor. Cihaz çevrimiçiyse "Sunucuya şu anda ulaşılamıyor… bağlantı düzelince otomatik olarak devam edilecek" mesajını, değilse çevrimdışı mesajını gösteriyor.
- **Yeni `hooks/useCanWrite.ts`:** `online && !isOfflineSession`. Profile (hesap silme), Home (doğrulama e-postası) ve Keşif Soruları (soru/cevap) artık bunu kullanıyor. Önceden sunucu çökükken bu butonlar açık kalıyordu (`online` true olduğu için). Sayfalardaki değişken adı `canWrite` oldu.
- **Testler:**
  - Yeni `OfflineBanner.test.tsx` (3): gizli, çevrimdışı ve sunucuya ulaşılamıyor durumları.
  - `AuthContext.test.tsx` +2: çevrimiçiyken 30 sn sonra yeniden deneyip canlı oturuma geçme; çevrimdışıyken zamanlayıcıyla deneme yapmama.

---

## Faz 5 — Sertleştirme

ROADMAP Faz 5 maddelerinden **sadece CSP** frontend tarafında ve karar gerektirmeden yapılabiliyordu. Diğerleri bilerek bekliyor:

| Madde                                                                       | Durum             | Neden bekliyor                                                                           |
| --------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------- |
| CSP (Report-Only → zorunlu)                                                 | 🟡 Report-Only ✅ | Zorunlu mod gerçek cihaz konsolu temiz görüldükten sonra (hatırlatmalara bakın)          |
| Token'ları query string yerine body'de göndermek (SEC-8)                    | ⏸️                | Backend değişikliği gerekiyor                                                            |
| `matchSignature` ve e-posta domain doğrulamasının backend'de teyidi (SEC-9) | ⏸️                | Backend; locale kararıyla birlikte ele alınmalı                                          |
| Web Push                                                                    | ⏸️                | Backend (VAPID) ve maliyet kararı                                                        |
| Hata izleme (Sentry vb.)                                                    | ⏸️                | Servis seçimi ve KVKK kararı                                                             |
| a11y denetimi                                                               | ✅ (Faz 4b)       | jsx-a11y hata seviyesinde, 0 uyarı. axe ile otomatik tarama E2E ile birlikte yapılabilir |

### CSP

- **Politika:** `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://yilbasikovani-api.ituacm.com wss://yilbasikovani-api.ituacm.com; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`
  - `'unsafe-inline'` ve `'unsafe-eval'` yok.
  - `data:` sadece görsellerde var: Vite 4 KB altındaki SVG çerçeveleri inline ediyor.
- **Envanter:** Build'de inline `<script>`/`<style>` yok, `eval`/`new Function` yok. Harici URL'ler sadece navigasyon linkleri (X) ve kütüphane doküman metinleri. React'in `style` prop'u ve Chat'teki `--chat-input-height` CSSOM üzerinden ayarlandığı için `style-src`'den etkilenmiyor.
- **Doğrulama (2026-11-25):**
  - Aynı politika (mock API origin'iyle) **zorunlu** modda bir Node statik sunucusundan servis edildi (scratchpad, repo'ya girmedi).
  - Gezilen sayfalar: Home (showcase'e kadar), Match profili, Keşif Soruları + modal, Chat + uyarı modalı, Profil, Landing + showcase, Login, Kayıt + KVKK modalı.
  - Sonuç: **0 CSP ihlali.**
  - Kontrol: Bilerek eklenen bir inline script engellendi ve konsola düştü. Yani politika gerçekten uygulanıyordu.
- **nginx:** `nginx/security-headers.conf`'a `Content-Security-Policy-Report-Only` (`always`) eklendi. Snippet tüm `location`'larda dahil, `location /` server seviyesinden miras alıyor.
- **Kontrol edilemeyenler:**
  - Service worker kaydı CSP altında test edilemedi (uygulama içi tarayıcı SW desteklemiyor). `worker-src 'self'` ve `script-src 'self'` `sw.js` + `workbox-*.js` için yeterli olmalı.
  - Gerçek socket bağlantısı (`wss://`) mock'ta yoktu.

  İkisi de Report-Only aşamasında cihaz konsolunda görülecek.

### Değişiklik Günlüğü

- `nginx/security-headers.conf`: Report-Only CSP ve açıklaması.
- `.git-blame-ignore-revs`: Prettier commit'i (`e6b699a`).

---

## Node 24'e geçiş (2026-11-25)

- **Karar:** Yerelde zaten Homebrew `node@24` (24.16.0, npm 11.13.0) kurulu olduğu için Node 22 indirilmedi. Proje hedefi 24'e (güncel LTS) hizalandı. Vite 7 (`^20.19 || >=22.12`) ve Vitest 5 (`@types/node ^22 || >=24`) ile uyumlu.
- **Değişenler:**
  - `.nvmrc`: 22 → 24
  - `Dockerfile`: `node:22-slim` → `node:24-slim`
  - README'deki Docker bölümü
  - `package.json`/lock: `vitest` ve `@vitest/coverage-v8` `^5.1.1` (kurulu 5.1.2)
- **Doğrulama (Node 24.16):** `vitest run` → 88/88 ✅ · coverage ✅ · `eslint .` → 0 ✅ · `tsc -b` ✅ · `vite build` ✅ · `prettier --check` ✅ · `npm audit --omit=dev` → 0 ✅ · `npm audit` (dev) → 4 moderate (critical yok).
- **Kontrol edilmedi:** `docker build`. Yerelde Docker yok; `node:24-slim` imajıyla build deploy öncesi denenmeli.
- **Yerel ortam notu:** nvm'in Node 20'si PATH'te Homebrew'den önce geliyor. Global ayarlara dokunulmadı; bu projede `nvm use system` ile Homebrew Node 24'e geçilebilir.
