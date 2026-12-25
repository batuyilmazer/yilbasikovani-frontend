# Backend implementasyon raporu: canlı güncellemeler, faz kuralları ve Web Push

> Hedef okuyucu: `itu-secretsanta-backend` geliştiricileri.
> Frontend bu dokümandaki sözleşmeye göre yazıldı. **Aralık 2026 güncellemesi:** backend Web Push'u kendi sözleşmesiyle uyguladı ve frontend ona uyarlandı (§4). Push artık `GET /features`'taki `push` bayrağıyla açılıyor; `VITE_PUSH_ENABLED` kaldırıldı.
> Durum etiketleri: ✅ backend'de bugün olanla çalışıyor · 🟡 önerilen iyileştirme (frontend olmadan da çalışır) · 🔴 frontend tarafı hazır, backend bekleniyor.

## 1. Özet

| Konu                                             | Frontend durumu                                                                                | Backend'den beklenen                                                                         |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Faz değişimini açık sayfada görmek               | ✅ Merkezi status store `/status`'u periyodik, olay bazlı ve faz tarihinde çeker               | 🟡 `/status` için `Cache-Control: no-store`, faz geçişini tarihte yapmak, `serverTime` alanı |
| Keşif sorularında partner güncellemeleri         | ✅ `/live` olayları; 30 sn polling (socket bağlıyken 5 dk) + odak/görünürlük/online yenilemesi | ✅ `/live` (`discoveryAnswered`, `questionsChanged`, #16)                                    |
| Kaçırılan chat mesajları                         | ✅ Socket yeniden bağlanınca ve uygulamaya dönünce geçmiş yeniden çekilip birleştirilir        | ✅ Değişiklik gerekmiyor                                                                     |
| Uygulama kapalıyken bildirim (faz, mesaj, keşif) | ✅ Abonelik akışı, service worker push handler'ı ve ayar ekranı                                | ✅ VAPID, endpoint'ler ve gönderim servisi (§4, #15)                                         |
| Uygulama arka plandayken bildirim / ikon rozeti  | ✅ Yerel bildirim ve Badging API (backend gerekmez)                                            | —                                                                                            |
| Faz-bağımsız minigame'ler                        | ✅ `src/status/phaseConfig.ts` içinde faz listesiyle kayıt altyapısı                           | Oyun endpoint'leri aynı faz listelerini zorlamalı (bkz. §3.3)                                |

## 2. Frontend'in bugün yaptığı (backend yükü ve davranışı için)

### 2.1 `GET /status` (merkezi status store)

Kaynak: `src/status/statusStore.ts`, `src/status/StatusProvider.tsx`, `src/status/useAppStatus.ts`.

Tüm sayfalar (Home, Countdown, Profile, MatchProfile, DiscoveryQuestions, Chat) status'u tek bir store'dan okur. Store `/status`'u şu durumlarda çeker:

| Tetikleyici                                                                           | Sıklık / koşul                                                                       |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Uygulama açılışı                                                                      | 1 kez                                                                                |
| Periyodik                                                                             | Sayfa görünürken **2 dakikada bir**; arka planda durur; cihaz offline'ken atlanır    |
| Sayfa yeniden görünür / pencere odak / bfcache'ten dönüş                              | En fazla **10 saniyede bir**                                                         |
| `online` olayı                                                                        | Her zaman                                                                            |
| Bir sonraki fazın hedef tarihi (`registrationDeadline`, `matchingDate`, `revealDate`) | Tarihten **1,5 sn sonra** (arka planda da)                                           |
| Tarih geçti ama faz hâlâ eski                                                         | 5 sn, 10 sn, 20 sn, 30 sn, sonra 60 sn arayla; tarihten sonra **en fazla 20 dakika** |
| `matchReady` / `chatOpened` push mesajı (açık sekmeye iletilir)                       | Hemen                                                                                |

Tahmini yük: aynı anda açık N kullanıcı için ≈ N/120 istek/sn. Faz tarihinde ise tüm açık istemciler 1,5 sn içinde birer istek atar. 2.000 açık sekme için bu yaklaşık 2.000 istek/2 sn demek. `/status` ucuz ve herkese açık bir endpoint olduğu için bu yük sorun olmamalı, ama cache'lenebilir olması iyi olur (bkz. §3.1).

Service worker `/status` için artık **NetworkFirst** kullanıyor (önceden StaleWhileRevalidate idi; o strateji polling'de bayat cevabı döndürüp faz değişimini bir tur geciktiriyordu). Cache yalnızca offline fallback olarak kalıyor.

### 2.2 Keşif soruları

Kaynak: `src/pages/DiscoveryQuestions.tsx`, `src/live/useLiveRefresh.ts`.

Sayfa açıkken ve cihaz online'ken **30 saniyede bir** ve uygulamaya dönüşte şu üç istek paralel atılır: `GET /questions`, `GET /questions/my-answers` ve `GET /questions/partner-answers`. Cevap penceresi açıkken polling durur. Socket olayı gelirse (§5) bu polling'in aralığı uzatılabilir ya da polling tamamen kaldırılabilir.

### 2.3 Chat

Kaynak: `src/pages/Chat.tsx`.

- Socket her yeniden bağlandığında (`connect`, ilki hariç) ve uygulama öne geldiğinde `GET /chat/messages?limit=100&offset=0` çekilir ve mesajlar `id` üzerinden tekilleştirilip birleştirilir. Bu yüzden **mesaj `id`'leri benzersiz ve kalıcı olmalı**. Bugün de öyleler.
- `io server disconnect` sonrası socket.io kendiliğinden yeniden bağlanmaz. Frontend, kullanıcı uygulamaya döndüğünde ya da cihaz yeniden online olduğunda `socket.connect()` çağırır.
- Faz `DELIVERY_AND_CHAT_PHASE` dışına çıkınca (`OVER`) sayfa socket'i kapatır ve "Chat şu anda aktif değil" gösterir. Backend'in de bu fazda bağlantıyı `PHASE_NOT_OPEN` ile reddetmesi beklenir. Bugünkü davranış bu.

## 3. Faz kuralları

### 3.1 `/status` sözleşmesi

```jsonc
// GET /status  (auth gerekmez)
{
  "status": {
    "currentState": "MATCHED_PHASE", // REGISTRATION_OPEN | REGISTRATION_CLOSED | MATCHED_PHASE | DELIVERY_AND_CHAT_PHASE | OVER
    "registrationDeadline": "2026-12-10T21:00:00.000Z", // ISO 8601, UTC
    "matchingDate": "2026-12-15T21:00:00.000Z",
    "revealDate": "2026-12-20T21:00:00.000Z",
    "serverTime": "2026-12-15T20:59:58.120Z", // 🟡 ÖNERİ, opsiyonel (aşağıya bkz.)
  },
}
```

Kurallar:

1. ✅ `currentState` her zaman yukarıdaki beş değerden biri olmalı. Bilinmeyen bir değer gelirse frontend tüm özellikleri kapalı sayar.
2. 🟡 **Faz geçişi hedef tarihte yapılmalı.** Frontend'in geri sayımı `REGISTRATION_OPEN → registrationDeadline`, `REGISTRATION_CLOSED → matchingDate`, `MATCHED_PHASE → revealDate` eşlemesini kullanır ve tarihten 1,5 sn sonra `/status`'u sorar. Geçiş gecikirse (örneğin eşleştirme job'u uzun sürerse) frontend 20 dakika boyunca sık aralıklarla sorar, sonra 2 dakikalık polling'e döner. Eşleştirme 20 dakikadan uzun sürecekse `matchingDate` buna göre ayarlanmalı.
3. 🟡 **Tarihler değişirse** (admin ertelemesi), frontend bunu bir sonraki polling'de (≤ 2 dk) ya da bir faz push'uyla (§4) görür ve geri sayımı yeniden kurar.
4. 🟡 **Cache başlığı:** `Cache-Control: no-store` (ya da en fazla `max-age=5`) önerilir. Uzun bir HTTP cache'i polling'i etkisiz bırakır.
5. 🟡 **`serverTime`** (opsiyonel): Cihaz saati yanlışsa geri sayım ve faz zamanlayıcısı kayar. Alan eklenirse frontend saat farkını düzeltebilir. Bugün bu alan okunmuyor; eklenmesi hiçbir şeyi bozmaz.
6. `DELIVERY_AND_CHAT_PHASE` ve `OVER` için hedef tarih yok. `OVER`'a geçiş elle yapılıyorsa ya da bir `eventEndDate` varsa, bu tarihin `/status`'a eklenmesi önerilir. Frontend bu durumda `OVER` için de geri sayım ve zamanlayıcı kurabilir; bunun için `getNextPhaseInfo`'da tek satırlık bir değişiklik yeterli.

### 3.2 Özellik → faz tablosu (frontend config'i)

Kaynak: `FEATURE_PHASES`, `src/status/phaseConfig.ts`. Backend aynı kuralları API seviyesinde zorlamalı. Frontend yalnızca butonları gizler, güvenlik sınırı değildir.

| Özellik                        | Açık olduğu fazlar                         | Backend'in zorlaması                                                          |
| ------------------------------ | ------------------------------------------ | ----------------------------------------------------------------------------- |
| Eşleşme profili (`GET /match`) | `MATCHED_PHASE`, `DELIVERY_AND_CHAT_PHASE` | Diğer fazlarda 403/409 + kod (örn. `PHASE_NOT_OPEN`)                          |
| Keşif soruları (`/questions*`) | `MATCHED_PHASE`, `DELIVERY_AND_CHAT_PHASE` | Aynı                                                                          |
| Chat (REST + socket)           | `DELIVERY_AND_CHAT_PHASE`                  | ✅ Socket bugün `PHASE_NOT_OPEN` ile reddediyor; REST de aynı kuralı izlemeli |
| Hesap silme                    | `REGISTRATION_OPEN`                        | Diğer fazlarda reddet                                                         |

Faz değiştiğinde frontend şunları yapar: `/match`'i ve keşif verisini yeniden çeker, Chat sayfasını açar ya da kapatır, Home'daki "Arkadaşının Profili" butonunu ve MatchProfile'daki "Mesajlaş" butonunu günceller. Backend'in faz değişiminde ayrıca bir şey göndermesi gerekmez. Push (§4) ve socket olayı (§5) yalnızca gecikmeyi azaltır.

### 3.3 Minigame'ler

Kaynak: `MinigameDefinition`, `MINIGAMES` ve `openMinigames()` (`src/status/phaseConfig.ts`).

Her oyun faz-bağımsız bir modül olarak tanımlanır:

```ts
{ id: 'guess', title: 'Kim Bu?', path: '/games/guess',
  phases: ['MATCHED_PHASE', 'DELIVERY_AND_CHAT_PHASE'],   // oynanabilir
  readOnlyPhases: ['OVER'] }                               // sonuçlar görünür, yazma yok
```

Backend için öneriler:

- Endpoint'ler `/games/<id>/...` altında toplansın. Her oyunun açık olduğu fazlar backend config'inde de tutulsun (tercihen tek kaynak). Kapalı fazda yazma istekleri `403 { error: "GAME_NOT_OPEN" }` dönsün.
- 🟡 İleride faz listeleri runtime'da değiştirilecekse `/status`'a opsiyonel bir `games: [{ id, availability: "open" | "read-only" | "closed" }]` alanı eklenebilir. Frontend bu alan geldiğinde onu config'e tercih edecek şekilde genişletilebilir. Şimdilik frontend'deki statik config yeterli.
- Oyun skorları ya da partner hamleleri canlı gösterilecekse §5'teki olay modeline `gameUpdated { gameId }` eklenmesi yeterli. Frontend'de `src/live/liveEvents.ts`'e tek bir tür eklenir.

## 4. Web Push ✅

Frontend tarafı hazır:

- `src/pwa/notifications.ts`: izin, abonelik ve senkronizasyon.
- `src/api/push.ts`: endpoint çağrıları ve tipler.
- `public/push-sw.js`: service worker'daki `push` ve `notificationclick` handler'ları.
- `src/pwa/NotificationSettings.tsx`: Profil sayfasındaki "Bildirimler" bölümü (bu cihazda aç/kapat).
- `src/pwa/NotificationPreferences.tsx`: Profil Ayarları'ndaki "Bildirim tercihleri" kartı (`GET/PATCH /me/notification-preferences`).
- Logout ve hesap silmede abonelik silinir.

Frontend push uçlarını yalnızca `GET /features` → `push.available` doğruyken çağırır (`src/status/serverFeatures.ts`). Bayrak kapalıyken yalnızca yerel bildirimler çalışır.

### 4.1 VAPID

- Bir kez `web-push generate-vapid-keys` çalıştırılır. Çıkan anahtarlar env'e konur: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` ve `VAPID_SUBJECT=mailto:...` (ya da `https://yilbasikovani.ituacm.com`).
- Node için `web-push` paketi önerilir.
- Anahtar değişirse tüm abonelikler geçersiz olur. Anahtar etkinlik boyunca sabit tutulmalı.

### 4.2 Endpoint'ler

Hepsi JSON kullanır. Hata gövdeleri bugünkü formatta olmalı (`{ error: "CODE", message: "..." }`).

#### `GET /push/vapid-public-key`, auth yok

```json
200 { "publicKey": "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U" }
```

URL-safe base64 (padding'siz), yani `web-push`'un ürettiği formatta olmalı.

#### `POST /push/subscriptions`, auth gerekli (Bearer)

İstek gövdesi, tarayıcının `PushSubscription.toJSON()` çıktısıdır:

```jsonc
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/abc...", // https, en fazla ~1 KB
  "expirationTime": null, // number (ms epoch) | null
  "keys": { "p256dh": "BN...", "auth": "k8J..." },
}
```

- **Upsert by `endpoint`:** Frontend bu isteği her uygulama açılışında tekrarlar (`syncPushSubscription`). Kayıt varsa güncellenir. Kayıt başka bir kullanıcıya aitse **yeni kullanıcıya taşınır**, çünkü cihaz el değiştirmiştir.
- Cevap: `204` ya da `200 { "success": true }`.
- Doğrulama: `endpoint` https olmalı; `keys.p256dh` ve `keys.auth` boş olmamalı. Geçersizse `400 VALIDATION_ERROR` dönülür.
- Kullanıcı başına makul bir üst sınır olmalı (örneğin 10 cihaz). Sınır aşılırsa en eski kayıt silinir.

#### `DELETE /push/subscriptions`, auth gerekli

```json
{ "endpoint": "https://fcm.googleapis.com/fcm/send/abc..." }
```

- Kayıt yalnızca isteği atan kullanıcıya aitse silinir. Kayıt yoksa da `204` dönülür (idempotent).
- **Not:** Bu `DELETE` isteğinin gövdesi var. CORS ve body-parser `DELETE` gövdesini kabul etmeli. Kabul etmiyorsa alternatif olarak `POST /push/subscriptions/delete` açılabilir; frontend'de değişiklik tek satır.
- Frontend bu isteği logout'tan **önce** atar (oturum hâlâ geçerliyken). 🟡 Ek güvence için `POST /auth/logout` sırasında, o oturumun cihazına (`deviceId`) bağlı abonelikleri silmek de önerilir. Bunun için aboneliğe `deviceId` kaydedilebilir (refresh cookie'deki cihaz kimliği).
- `DELETE /auth/me` (hesap silme) kullanıcının tüm aboneliklerini cascade ile silmeli.

### 4.3 Veri modeli (öneri, Prisma)

```prisma
model PushSubscription {
  id         String   @id @default(cuid())
  userId     String
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  endpoint   String   @unique
  p256dh     String
  auth       String
  expiresAt  DateTime?
  deviceId   String?  // opsiyonel: logout'ta cihaz bazlı temizlik için
  userAgent  String?
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
  lastSuccessAt DateTime?
  @@index([userId])
}
```

### 4.4 Push payload şeması (backend'in uyguladığı)

Service worker (`public/push-sw.js`) ve `PushPayload` tipi (`src/api/push.ts`) backend'in gönderdiği biçimi bekler:

```ts
interface PushPayload {
  type: 'announcements' | 'matchReady' | 'chatOpened' | 'newMessage' | 'gameInvites'; // = tercih alanları
  title: string;
  body: string; // KİLİT EKRANINDA görünür, kişisel içerik koyulmaz
  url?: string; // uygulama içi yol (varsayılan "/home")
  tag?: string; // aynı tag'li bildirimler birbirinin yerine geçer
  badgeCount?: number; // newMessage'da okunmamış mesaj sayısı (#15); yoksa ikonda sadece nokta
}
```

Service worker'ın davranışı:

- Uygulamanın açık bir sekmesi varsa mesaj sekmeye iletilir. Sekme `matchReady` ve `chatOpened` için `/status`'u, `newMessage` için chat geçmişini hemen yeniden çeker. `matchReady` eş değişince de gelir: service worker saklanan kişisel cevapları siler, sekme `matchChanged`'deki gibi davranır. `announcements` ve `gameInvites` ekranda bir şeyi değiştirmez.
- Sekme görünürse bildirim gösterilmez, çünkü sayfa değişikliği zaten gösteriyor. Değilse bildirim ve ikon rozeti gösterilir.
- Bildirime tıklanınca açık sekme öne getirilir ve `url`'e gidilir. Açık sekme yoksa yeni pencere açılır. Başka origin'e giden URL'ler yok sayılır.

### 4.5 Ne zaman, kime, ne gönderiliyor

| `type`          | Tetikleyici                         | Alıcılar                      | `url`              | `tag`                   |
| --------------- | ----------------------------------- | ----------------------------- | ------------------ | ----------------------- |
| `matchReady`    | → `MATCHED_PHASE`                   | Eşleşmesi olanlar             | `/match`           | `match-ready`           |
| `chatOpened`    | → `DELIVERY_AND_CHAT_PHASE`         | Eşleşmesi olanlar             | `/chat`            | `chat-opened`           |
| `newMessage`    | Mesaj kaydedildi, alıcı çevrimdışı  | Alıcı (5 dakikada en fazla 1) | `/chat`            | `new-message`           |
| `announcements` | Admin push kanallı duyuru yayınladı | Duyurunun kitlesi             | duyurunun `url`'i  | `announcement:<id>`     |
| `gameInvites`   | Eş kelime yarışına davet etti       | Davet edilen                  | `/games/word-race` | `word-race-invite:<id>` |

Frontend'in yerel bildirimleri (`PHASE_ANNOUNCEMENTS` ve chat) aynı olaylar için **aynı metin, tag ve url'i** kullanıyor; böylece hem yerel hem push bildirimi gelirse ikincisi birincinin yerine geçer. `REGISTRATION_CLOSED` ve `OVER` için backend push göndermiyor, yalnızca yerel bildirim var (`tag: phase`). Önerilen ek bildirimler (keşif sorusu, doğrulama hatırlatması, diğer fazlar, `badgeCount`): backend issue #15.

**Aşağıdaki kurallar ilk öneriden kalma; backend'in davranışı için kodu esas alın.**

Gönderim kuralları:

- **Chat throttle:** Aynı alıcıya `NEW_MESSAGE` en fazla 60 saniyede bir gönderilmeli. Tag aynı olduğu için bildirimler zaten üst üste biner, ama push servisleri spam'i cezalandırır. 🟡 Alıcı chat socket'inde bağlıysa ve odadaysa push atlanabilir; service worker görünür sekmede bildirimi zaten bastırıyor.
- **`badgeCount`:** Alıcının okunmamış mesaj sayısı biliniyorsa gönderilsin (opsiyonel).
- **Web Push seçenekleri:**
  - `TTL`: `PHASE_CHANGED` için 24 saat, `NEW_MESSAGE` ve soru bildirimleri için 1 saat.
  - `urgency`: `PHASE_CHANGED` için `high`, diğerleri için `normal`.
  - `topic` (= `tag`): Aynı topic'li bekleyen mesajlar push servisinde birleşir.
- **Hata yönetimi:** Push servisi `404` ya da `410` dönerse abonelik silinir. `429` ve `5xx` için backoff ile en fazla 3 deneme yapılır. Başarılı gönderimde `lastSuccessAt` güncellenir.
- **Toplu gönderim:** `PHASE_CHANGED` binlerce aboneye gider. Bir kuyrukta (örneğin BullMQ) eş zamanlılık ~50 ile gönderilmeli. Faz geçişini yapan iş, push kuyruğunu doldurduktan sonra bitmeli; push'lar faz geçişini bloklamamalı.
- **iOS:** Push yalnızca ana ekrana eklenmiş PWA'da çalışır (iOS 16.4+). Backend için fark yok; endpoint `web.push.apple.com` olur.

### 4.6 Abonelik yenileme

Tarayıcı aboneliği yenileyebilir (`pushsubscriptionchange`). Access token yalnızca bellekte tutulduğu için service worker kimlik doğrulamalı istek atamaz. Bunun yerine frontend her açılışta mevcut aboneliği `POST /push/subscriptions` ile yeniden gönderir (upsert). Eski endpoint ilk başarısız gönderimde `410` ile temizlenir. Backend'de ek bir endpoint gerekmez.

## 5. Canlı socket olayları: `/live` ✅

> Backend #16 (`586daa9`) ile geldi. Frontend: `src/live/liveSocket.ts` (bağlantı ve olay eşlemesi), `src/live/liveConnection.ts` (bağlı mı), `src/pwa/LiveBridge.tsx` (açma/kapama).

- Bağlantı: `io(`${API}/live`, { auth: { accessToken } })`, diğer namespace'lerle aynı kimlik doğrulama ve `connect_error.data.code` kodları. Faz kuralı yok; backend'in `live` bayrağı kapalıysa `FEATURE_DISABLED`.
- Frontend socket'i giriş yapılmışken ve `/features`'ta `live` açıkken açıyor. Ret gelirse socket kapanıyor, sayfalar polling'le devam ediyor. socket.io-client bu yüzden ana pakete girmiyor, bağlantı açılırken ayrıca yükleniyor.
- Yeniden bağlanınca bütün sinyaller bir kez tetikleniyor: sunucu kaçırılan olayları tutmuyor.
- Socket bağlıyken keşif soruları polling'i 30 sn'den 5 dk'ya, okunmamış mesaj sayısınınki 1 dk'dan 5 dk'ya iniyor. `/status` polling'i (2 dk, faz tarihinde ayrıca) değişmedi.

| Olay                    | Kime                   | Payload                         | Frontend tepkisi                                                                                          |
| ----------------------- | ---------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `statusChanged`         | herkes                 | `{ currentState }`              | `/status` yeniden çekilir                                                                                 |
| `questionsChanged`      | herkes                 | `{}`                            | Keşif soruları sayfası yeniden çeker                                                                      |
| `discoveryAnswered`     | eş                     | `{ questionId }`                | Aynı                                                                                                      |
| `newMessage`            | alıcı                  | `{ matchId }`                   | Sohbet geçmişi ve okunmamış sayısı yeniden çekilir                                                        |
| `unreadCount`           | alıcı; okuyunca okuyan | `{ count }`                     | Okunmamış sayısı yeniden çekilir                                                                          |
| `announcementPublished` | hedef kitle            | `{ id }`                        | Ana sayfa zilinin noktası ve duyurular sayfası yenilenir                                                  |
| `drawGuess`             | tahmin eden / çizen    | `{ id }`                        | Çiz-tahmin sayfası yeniden çeker                                                                          |
| `matchChanged`          | eşi değişen            | `{}`                            | Eski eşin çevrimdışı verisi silinir; eşleşme, sohbet, keşif, çizimler ve okunmamış sayısı yeniden çekilir |
| `gameInvite`            | davet edilen           | `{ game, inviteId, expiresAt }` | Kullanılmıyor: oyun açıkken `/games` socket'i her sayfada bağlı                                           |
| `gameInviteClosed`      | iki taraf              | `{ game, inviteId, reason }`    | Aynı                                                                                                      |

Mock backend'de de var: sohbette eşin cevabı `newMessage` ve `unreadCount` gönderiyor, konsoldan `window.mockLive('statusChanged', { currentState: 'OVER' })` ile her olay denenebiliyor. `window.mockMatchChanged()` kullanıcıya boş sohbetli yeni bir eş verir.

## 6. Altyapı notları

- **nginx:** `/push-sw.js` için `Cache-Control: no-cache` bloğu eklendi (`nginx.conf`). `sw.js` bu dosyayı `importScripts` ile yüklediği için, bayat bir kopya push handler'ını eski sürümde bırakabilirdi.
- **CSP:** Push için `connect-src`'ye ekleme gerekmez. Push servisine bağlanan taraf tarayıcı.
- **CORS:** `DELETE /push/subscriptions` gövdeli bir istek. `Access-Control-Allow-Methods` bu metodu içermeli, preflight geçmeli.

## 7. Kabul kontrol listesi (backend)

- [ ] `/status` faz geçişini hedef tarihte (en geç birkaç dakika içinde) yansıtıyor; `Cache-Control: no-store`.
- [ ] `/match`, `/questions*` ve `/chat/messages` faz dışı isteklerde tutarlı bir hata kodu dönüyor.
- [ ] `GET /push/vapid-public-key`, `POST /push/subscriptions` (endpoint'e göre upsert, kullanıcıya taşıma) ve `DELETE /push/subscriptions` (idempotent) çalışıyor.
- [x] Faz geçişinde `matchReady` / `chatOpened` push'u kuyruğa giriyor (§4.5).
- [ ] Chat mesajında alıcıya throttle'lı ve içeriksiz `NEW_MESSAGE` push'u gidiyor.
- [ ] Keşif sorusu sorulduğunda ve cevaplandığında partnere `NEW_QUESTION` ya da `QUESTION_ANSWERED` push'u gidiyor.
- [ ] `404`/`410` dönen abonelikler siliniyor; hesap silmede abonelikler cascade ile siliniyor.
- [ ] (Opsiyonel) `user:<id>` odası ve `phaseChanged`, `questionAsked`, `questionAnswered` socket olayları.
- [ ] (Opsiyonel) `/status`'a `serverTime`, `games` ve bitiş tarihi alanları.
