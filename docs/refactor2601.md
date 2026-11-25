# Refactor 2601 — İlerleme Takibi

Kaynak plan: [ROADMAP.md](./ROADMAP.md) · Başlangıç: 2026-11-25 · Branch: `main` @ `2311821`

Durum: ⬜ Bekliyor · 🔄 Devam ediyor · ✅ Tamamlandı · ⏸️ Ertelendi

---

## ⏰ Hatırlatmalar

- [ ] **CI/CD ekle (ertelendi).** `.github/workflows/testbuild` dosyası uzantısız olduğu için GitHub Actions tarafından çalıştırılmıyor. Şimdilik bilerek dokunulmadı. Yapılacaklar: dosyayı `.github/workflows/ci.yml` olarak yeniden adlandır, `tsc` + `lint` + `test` + `build` adımlarını ekle, bundle boyutu bütçesi koy. Deploy (CD) adımı ayrıca planlanacak. (ROADMAP: TD-1, Faz 0.3, Faz 1.3)

---

## Faz 0 — Acil düzeltmeler

| # | İş | Durum | Not |
|---|---|---|---|
| 0.1 | nginx güvenlik header'ları (SEC-1, SEC-2) | ✅ | Gerçek nginx ile **test edilmedi** (yerelde nginx/docker yok) |
| 0.1b | `.dockerignore` (ek) | ✅ | Plan dışı, ama Faz 0 kapsamında |
| 0.2 | Bağımlılık açıkları — `npm audit fix` (SEC-3) | ✅ | Prod: 0 açık. Dev: 7 moderate (aşağıya bakın) |
| 0.3 | CI workflow düzeltmesi (TD-1) | ⏸️ | Ertelendi, yukarıdaki hatırlatmaya bakın |
| 0.4 | Lint hataları (TD-3) | ✅ | 6 hata + 1 uyarı → 0 |
| 0.5 | Ölü kod ve asset temizliği (TD-4, TD-5; Faz 1.5'ten öne çekildi) | ✅ | |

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
- `VerifyEmail.tsx`: `exhaustive-deps` uyarısı giderilirken bir hata da düzeltildi. Ref önceden istek *başarılı olduktan sonra* set ediliyordu, bu yüzden StrictMode'un çift effect çalıştırması tek kullanımlık token ile iki istek gönderebiliyordu. Artık ref istekten önce set ediliyor. `refreshUser` ayrı bir effect'e taşındı; auth yüklenmesi doğrulamadan sonra bitse de kullanıcı yenileniyor.

### 0.5 — Ölü kod ve asset'ler
- Kod: `getStatistics` ve `Statistics*`/`InterestAreaStatistic`/`TestAnswerStatistic`/`TestQuestionStatistic` tipleri, `logoutAllApi`, `APP_STATE_LABELS` (ve `TODO`'su), `CAMPUS_LABELS`.
- Asset'ler (11): `public/vite.svg`, `public/images/Logo_legacy.png`, `public/images/imageGift.png`, `src/assets/{bg_hobby,frameP,modalbox,react,statisticBg,statisticNameBg,statisticPercentBg,statisticRankBg}.svg`.
- Bağımlılık: `@types/react-router-dom` (v5 tipleri; v7 kendi tiplerini içeriyor).
- Bilerek tutulanlar: `JoinedRoomEvent` (socket sözleşmesini belgeliyor), dosya içinde kullanılan ama export edilen tipler (`Session`, `ApiError` vb.), `emailTemplate/` (backend e-posta şablonu).
