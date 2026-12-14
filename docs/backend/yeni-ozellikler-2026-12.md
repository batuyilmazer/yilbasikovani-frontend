# Backend'in yeni özellikleri (Aralık 2026): ayrıntılı rapor

Kaynak: `arcaerdogar/itu-secretsanta-backend` ana dalı (P5 fazı). Bu rapor frontend'de karşılığı **olmayan** özellikleri anlatıyor: ne yaptıkları, sözleşmeleri ve frontend'e ne iş çıkardıkları. Kıran değişiklikler ve hata biçimi [backend-degisiklikleri-2026-12.md](./backend-degisiklikleri-2026-12.md) içinde.

> **İTÜPlace son üründe yok.** Backend'deki `place` modülü (REST `/place/*`, socket `/place`, `/admin/place/*`, `PLACE_AREA` rapor hedefi) ölü kod sayılıyor ve frontend'de karşılığı yapılmayacak. Bayrak kapalı kaldığı sürece kullanıcıya bir etkisi yok. Backend'den kaldırılması ayrı bir karar.

## 0. Özet tablo

| Özellik            | Bayrak           | Faz kuralı                          | Giriş            | Takma ad     | Frontend işi          |
| ------------------ | ---------------- | ----------------------------------- | ---------------- | ------------ | --------------------- |
| Özellik bayrakları | –                | –                                   | Gerekmez         | –            | Küçük, ön koşul       |
| Web Push           | `push`           | Ayarlanabilir                       | Gerekli          | –            | Orta (bkz. sohbet)    |
| Duyurular          | `announcements`  | Ayarlanabilir                       | Gerekli          | –            | Küçük                 |
| Takma ad           | –                | –                                   | Gerekli          | –            | Küçük, oyun ön koşulu |
| İçerik raporu      | –                | –                                   | Gerekli          | –            | Küçük, ortak bileşen  |
| Kelime yarışı      | `game.wordRace`  | Sabit: MATCHED ve DELIVERY_AND_CHAT | Gerekli          | Rastgele mod | Büyük                 |
| Eşle çiz-tahmin    | `game.drawGuess` | Sabit: MATCHED ve DELIVERY_AND_CHAT | Gerekli          | –            | ✅ (#18)              |
| Admin API          | –                | –                                   | Ayrı admin token | –            | ✅ `/admin` (bu repo) |

Bütün yeni özellikler **kapalı** geliyor: veritabanında bayrak kaydı yoksa özellik yok sayılıyor. Admin panelinden açılıyorlar.

## 1. Özellik bayrakları: `GET /features`

Frontend'in hangi menüyü, kartı ya da sayfayı göstereceğini öğrendiği tek uç. Giriş gerekmiyor; sonuç 5 saniye önbellekli.

```json
{
  "features": {
    "push": { "available": true },
    "announcements": { "available": true },
    "game.wordRace": { "available": false, "code": "PHASE_NOT_OPEN" },
    "game.drawGuess": { "available": false, "code": "FEATURE_DISABLED" }
  }
}
```

- `available = bayrak açık && faz kuralı`. Oyunlar yalnızca `MATCHED_PHASE` ve `DELIVERY_AND_CHAT_PHASE`'de açılıyor; bu kod içinde sabit, ayarla değişmiyor. Diğerlerinde admin `config.phases` ile faz kısıtı koyabiliyor (`null` = her faz).
- Bayrak kapalıyken REST `404 FEATURE_DISABLED`, faz dışındaysa `400 PHASE_NOT_OPEN` döner. Socket bağlantısı aynı kodlarla `connect_error` alır.
- Ayarlar (`config`) bu uçta **dönmüyor**: oyun süreleri gibi değerler oyun olaylarının içinde geliyor.

**Frontend:**

- Status'la birlikte uygulama açılışında çekilecek bir `useFeatures()` hook'u ya da context gerekiyor. Faz değişince (status polling) yeniden çekilmeli.
- Menü ve rotalar `available`'a göre gizlenmeli. Rota doğrudan açılırsa `code`'a göre "Bu özellik şu an kapalı" ya da "Oyunlar eşleşmeden sonra açılır" gibi bir boş durum gösterilmeli.
- ✅ `VITE_PUSH_ENABLED` kaldırıldı; push `features.push.available` ile açılıyor (`src/status/serverFeatures.ts`, `useServerFeature`).

## 2. Web Push

✅ Frontend'e bağlandı (ayrıntı: `live-updates.md` §4). Kısaca:

- Uçlar: `GET /push/vapid-public-key`, `POST /push/subscriptions`, `DELETE /push/subscriptions` (hepsi `push` bayrağına bağlı).
- Tercihler: `GET/PATCH /me/notification-preferences` (PATCH kısmi; en az bir alan) → `{ announcements, matchReady, chatOpened, newMessage, gameInvites }` (hepsi varsayılan `true`).
- Backend'in gönderdiği tipler: `matchReady`, `chatOpened`, `newMessage`, `announcements`, `gameInvites`. Frontend bu adları, tag'leri ve `/match` rotasını kullanıyor. Backend #15 ile `discoveryActivity` ve `eventUpdates` türleri, `GET /chat/unread-count`, `POST /chat/read`, push'ta `badgeCount` ve `/status`'ta isteğe bağlı `eventEndDate` geldi. ✅ Frontend: iki yeni tercih anahtarı (eski sunucuda eksik anahtar açık sayılıyor), yerel keşif ve faz bildirimleri aynı tür ve etiketle, "Mesajlaş" ve "Arkadaşının Profili" butonlarında okunmamış sayısı, sohbet açıkken gelen mesajlar okundu işaretleniyor, sohbet fazında ana sayfa geri sayımı `eventEndDate`'e kadar sayıyor, admin ayarlarında "Etkinlik bitişi" (boşaltınca `null`), e-posta doğrulama sayfasında bildirim açma kartı (backend 1/10/20. dakikada doğrulama hatırlatması gönderiyor).
- Bildirim gövdesi `{ type, title, body, url, tag }`. `url` uygulama içi yol (ör. `/games/word-race`, `/announcements`).

## 3. Duyurular

Admin bir duyuruyu üç kanaldan yayınlıyor: uygulama içi, push ve e-posta. Duyuru hemen ya da ileri bir tarihte yayınlanabiliyor (BullMQ gecikmeli iş). Hedef kitle: `ALL`, `VERIFIED`, `UNVERIFIED`, `MATCHED`, `UNMATCHED`.

### Kullanıcı ucu

`GET /announcements?page=1&pageSize=50` (giriş + `announcements` bayrağı):

```json
{
  "items": [
    {
      "id": "…",
      "title": "Kayıtlar uzatıldı",
      "body": "…",
      "url": "/register",
      "publishedAt": "2026-12-03T10:00:00Z"
    }
  ],
  "pagination": { "page": 1, "pageSize": 50, "total": 3 }
}
```

- Yalnızca yayınlanmış, uygulama içi kanalı açık ve kullanıcının kitlesine uyan duyurular, yeniden eskiye.
- `url` her zaman `/` ile başlayan bir uygulama içi yol (oltalamaya karşı backend doğruluyor) ya da `null`.
- **Okundu bilgisi yok.** "Yeni duyuru" rozeti için frontend son görülen `publishedAt`'i localStorage'da tutabilir.
- `body` düz metin (≤2000 karakter). Markdown ya da HTML değil: `white-space: pre-line` ile gösterilmeli, HTML olarak basılmamalı.

**Frontend:**

- `/announcements` sayfası: liste, sayfalama ("daha fazla"), boş durum.
- Ana sayfada son duyuru kartı ya da rozet.
- Push bildiriminde varsayılan `url` `/announcements` olduğu için rota bu adla açılmalı.
- ✅ Bağlandı (`src/announcements/`): `/announcements` sayfası ve ana sayfanın sağ üst köşesinde zil. Zildeki nokta, son görülen `publishedAt`'ten (localStorage, hesap başına) yeni bir duyuru varsa çıkıyor. `announcements` bayrağı kapalıyken zil gizli.

## 4. Takma ad

`PATCH /me/nickname { nickname }` → `{ nickname }`. `GET /me` artık `nickname` alanını da döner (`null` olabilir).

Kurallar:

- 3–20 karakter; harf (Türkçe dahil), rakam, `_`, `.`, `-`.
- Büyük/küçük harf duyarsız benzersiz (Türkçe küçük harfle karşılaştırılıyor).
- Küfür ve ayrılmış adlar yasak (`admin`, `moderator`, `itu`, `acm`, `santa`, `sistem` …).
- Kullanıcının kendi adını ya da soyadını içeremez.

Hatalar:

| Kod                    | Durum | Anlamı                                                                        |
| ---------------------- | ----- | ----------------------------------------------------------------------------- |
| `VALIDATION_ERROR`     | 400   | Uzunluk ya da karakter kuralı                                                 |
| `NICKNAME_NOT_ALLOWED` | 400   | Küfür, ayrılmış ad ya da gerçek ad (mesajda hangisi olduğu İngilizce yazıyor) |
| `NICKNAME_TAKEN`       | 409   | Başkası almış                                                                 |
| `NICKNAME_REQUIRED`    | 409   | Takma ad isteyen bir özelliğe takma adsız girilmeye çalışıldı                 |

Takma ad oyunlarda oyuncu adı olarak görünüyor; gerçek adın oyunlarda gösterilmemesi için var. Admin takma adı sıfırlayabiliyor (`POST /admin/users/:id/reset-nickname`), bu durumda kullanıcı yeniden seçmek zorunda.

**Frontend:**

- Profil ayarlarına "Takma ad" alt ekranı; aynı kurallarla istemci tarafı doğrulama.
- `NICKNAME_NOT_ALLOWED` tek kod olduğu için Türkçe metin genel kalmalı: "Bu takma ad kullanılamaz. Küfür, ayrılmış ad ya da kendi adını içermemeli."
- `NICKNAME_REQUIRED` gelen her yerde (oyunlar) takma ad seçme modalı açılmalı ve seçimden sonra işlem tekrar denenmeli.

## 5. İçerik raporu: `POST /reports`

Kullanıcıların takma adları ve oyun içeriklerini raporlaması için tek uç. Eşleşme raporları (`/match/report`) ayrı ve değişmedi.

```json
{
  "targetType": "WORD_RACE_GAME",
  "targetId": "kampus",
  "reason": "OFFENSIVE",
  "description": "…",
  "context": { "x": 10, "y": 20, "width": 8, "height": 8 }
}
```

| `targetType`      | `targetId`      | `context`                             |
| ----------------- | --------------- | ------------------------------------- |
| `NICKNAME`        | Kullanıcı id'si | –                                     |
| `WORD_RACE_GAME`  | Oyun id'si      | – (yalnızca oyuncular raporlayabilir) |
| `DRAW_CHAIN_STEP` | Adım id'si      | – (yalnızca o oyunun oyuncuları)      |

`reason`: `REAL_NAME`, `OFFENSIVE`, `SPAM`, `CHEATING`, `OTHER`. `description` ≤1000 karakter.

Cevap `201 { report: { id, targetType, targetId, reason, status, createdAt } }`.

Hatalar: `REPORT_TARGET_UNKNOWN` (400), `REPORT_TARGET_NOT_FOUND` (404), `CANNOT_REPORT_SELF` (400), `REPORT_ALREADY_EXISTS` (409, aynı hedef için açık rapor var), `RATE_LIMITED` (429, saatte 10).

**Frontend:** tek bir `ReportDialog` bileşeni yeterli (sebep seçimi + açıklama). Takma ad raporu oyundaki oyuncu adlarından açılmalı.

- ✅ `src/reports/ReportDialog.tsx` (sebep + isteğe bağlı açıklama, "Başka bir sebep"te açıklama zorunlu). Kelime yarışında oyun sonu ekranından ("Rakibini bildir" / "Match'ini bildir") ve geçmişteki yabancı oyunlarından açılıyor. Hedef `WORD_RACE_GAME` + oyun id'si; rakibin takma adı `context`'e ekleniyor. Takma adın kendisini (`NICKNAME`) raporlamak için frontend'de rakibin kullanıcı id'si yok; öneri backend #20'de.

## 6. Oyunlar: `/games` socket'i

İki oyun var. İkisi de yalnızca eşleşmeden sonraki fazlarda açık ve ikisinin durumu da tek bir API sürecinin hafızasında tutuluyor: sunucu yeniden başlarsa yarım oyunlar `ABORTED` olarak kapanıyor.

### Ortak kurallar

- Bağlantı: `io(`${API}/games`, { auth: { accessToken } })`. Chat'tekiyle aynı `connect_error.data.code` kodları geliyor (`NO_ACCESS_TOKEN`, `UNAUTHORIZED`, `ACCOUNT_SUSPENDED`, `FEATURE_DISABLED`, `PHASE_NOT_OPEN`). İki oyundan en az biri açıksa bağlantı kabul ediliyor.
- **İstemci olayları ack ile cevaplanıyor:** `{ ok: true, ...veri }` ya da `{ error: { code, message } }`. Ack verilmezse cevap `<olay>:result` olayıyla geliyor.
- Aynı kullanıcının birden fazla sekmesi olabilir. Son sekme kapanınca oyuncu kopmuş sayılıyor.
- Zaman alanları (`deadline`, `turnStartedAt`) sunucu saatiyle geliyor ve yanlarında `serverNow` var: istemci saat farkını buna göre düzeltmeli.

### 6.1 Kelime yarışı (`game.wordRace`)

İki kişilik oyun. Bir konu veriliyor (ör. "meyveler"). Oyuncular sırayla konuya uyan, daha önce söylenmemiş bir kelime yazıyor. Ortada bir çubuk var (`pos ∈ [-1, 1]`): sıra kimdeyse çubuk o oyuncunun kenarına doğru `speed` hızıyla kayıyor. Geçerli kelime sırayı karşıya geçiriyor ve hızı biraz artırıyor. Çubuk kimin kenarına ulaşırsa o kaybediyor.

Giriş yolları:

- **RANDOM:** `wordRace:queue` ile hızlı eşleşme kuyruğuna girilir (takma ad gerekli). İkinci kişi gelince oyun başlar.
- **MATCH:** `wordRace:invite` Secret Santa eşine davet gönderir; eşe `wordRace:invited { inviteId, from: "partner", expiresAt }` olayı ve push (`gameInvites`) gider. Eş `wordRace:accept { inviteId }` ya da `wordRace:decline { inviteId }` ile cevaplar. Davet `inviteTtlSec` (60 sn) sonra `wordRace:inviteExpired` ile düşer. Bu modda gerçek kimlik zaten biliniyor, takma ad gerekmiyor.

İstemci olayları: `wordRace:queue`, `wordRace:leaveQueue`, `wordRace:invite`, `wordRace:accept`, `wordRace:decline`, `wordRace:word { word }` (en fazla 60 karakter, saniyede en fazla 3 deneme), `wordRace:forfeit`, `wordRace:state`.

Sunucu olayları: `wordRace:start`, `wordRace:move`, `wordRace:state` (hepsi aynı durum biçiminde), `wordRace:end`, `wordRace:invited`, `wordRace:declined`, `wordRace:inviteExpired`, `wordRace:opponentDisconnected { reconnectGraceSec }`, `wordRace:opponentReconnected`.

Durum biçimi:

```json
{
  "gameId": "…",
  "mode": "RANDOM",
  "topic": { "id": "…", "name": "Meyveler" },
  "you": 0,
  "turn": 1,
  "pos": -0.12,
  "speed": 0.13,
  "turnStartedAt": 1765000000000,
  "deadline": 1765000006800,
  "serverNow": 1765000001000,
  "moves": [{ "by": 0, "word": "elma" }]
}
```

Çubuk konumu sürekli yayınlanmıyor. İstemci `pos + yön × speed × (şimdi − turnStartedAt)` formülüyle kendisi canlandırmalı (yön: `turn` 0 ise −1, 1 ise +1).

Bitiş: `wordRace:end { gameId, reason: TIMEOUT|FORFEIT|DISCONNECT|ABORTED, result: WIN|LOSS|ABORTED, moves }`. Kopan oyuncunun `reconnectGraceSec` (20 sn) içinde dönme hakkı var.

Hatalar: `ALREADY_IN_GAME`, `ALREADY_QUEUED`, `NICKNAME_REQUIRED`, `NO_PARTNER`, `PARTNER_BUSY`, `INVITE_NOT_FOUND`, `NO_TOPIC_AVAILABLE`, `NOT_IN_GAME`, `NOT_YOUR_TURN`, `GAME_OVER`, `WORD_NOT_IN_TOPIC`, `WORD_ALREADY_USED`, `RATE_LIMITED`.

REST: `GET /games/word-race/history?page&pageSize` (bitmiş oyunlar).

### 6.1.1 Kelime yarışı düzeltmeleri (backend #19, `agent/P0-01-test-infra` @ `53a9c47`)

- **Geri sayım:** her durumda `startsAt` var (`startDelaySec`, varsayılan 3 sn). Bu ana kadar çubuk kaymıyor, kelime `GAME_NOT_STARTED` ile reddediliyor. Formül: `pos(t) = pos + yön × speed × max(0, t − max(serverNow, startsAt))`.
- **Rakip:** `opponent` artık her durumda (`{ partner: true }` ya da `{ nickname }`), yalnızca `wordRace:start`'ta değil.
- **Davet:** `wordRace:invited` ve `wordRace:invite` ack'inde `serverNow` var. Bağlanınca bekleyen gelen davet o sokete yeniden gönderiliyor. `wordRace:cancelInvite` daveti geri çekiyor; her kapanışta iki tarafa `wordRace:inviteClosed { inviteId, reason: EXPIRED|CANCELLED|DECLINED|ACCEPTED }` gidiyor. Aynı eşe yeniden davet için `inviteCooldownSec` (30 sn) bekleniyor: `RATE_LIMITED`, `details.retryAfterSec`.
- **Kuyruk:** en fazla `queueTimeoutSec` (60 sn), sonra `wordRace:queueTimeout`. `wordRace:queue` ack'i `{ queued, expiresAt, serverNow }`. Kuyruktan yalnızca son sekme kapanınca çıkılıyor.
- **`wordRace:state` ack'i:** `{ state, queued, queueExpiresAt, incomingInvite, outgoingInvite, serverNow }`.
- Ack hataları artık `details` taşıyabiliyor: `{ error: { code, message, details? } }`.
- ✅ Frontend hepsini uyguluyor: oyun başında geri sayım, "Daveti geri çek", bekleme süresi mesajı, kuyrukta kalan süre ve zaman aşımı notu, yenilemeden sonra davet ve kuyruğun geri gelmesi.

### 6.1.2 Yaklaşık eşleştirme ve alternatif yazımlar (backend #34, #36)

- Tek harf hatası, bir kelime farkı ve alternatif yazımlar kabul ediliyor. `wordRace:move` ve ack yazılanı değil **asıl cevabı** taşıyor: "EHB" → "Elektronik ve Haberleşme Mühendisliği".
- Bir cevap hangi yazımıyla söylenirse söylensin bir kez sayılıyor; başka yazımı `WORD_ALREADY_USED` dönüyor.
- Admin: `POST /admin/games/topics/:id/words` `words` içinde `{ word, aliases }` alıyor; sonuçta `aliasesAdded`, `converted`, `conflicts` var. `GET` her cevabı `aliases` ile, konu listesi `aliasCount` ile dönüyor. `wordCount` yalnızca asıl cevapları sayıyor. Silme düz yazımlarla; asıl cevap silinince yalnızca ona bağlı alternatifler de siliniyor.
- ✅ Frontend: panelde "Cevap = alternatif, alternatif" satırıyla ekleme, alternatiflerin listede gösterimi; oyunda önceden söylenmiş cevap "Yanlış" yerine "Söylendi" görünüyor.
- Alternatifler [kelime-yarisi-alternatifler.json](./kelime-yarisi-alternatifler.json) listesinden 14 Aralık 2026'da canlıya yüklendi. **Kısa yazımları ayrı kelime olarak eklemeyin:** aynı cevap birden çok kez söylenebiliyor.

### 6.2 Eşle çiz-tahmin (`game.drawGuess`, backend #18)

Çizim zinciri (oda, 3–8 kişi) kaldırıldı; yerine Secret Santa eşleri arasında eşzamansız bir oyun geldi:

1. Çizen bir resim çizer ve ne çizdiğini yazar (`answer`, en fazla 60 karakter).
2. Eşi resmi görür, yazıyı görmez ve bir kez tahmin eder.
3. Tahminden sonra yazı ve tahmin ikisine de açılır (`isCorrect`, sunucu normalize ederek karşılaştırıyor).

- **Kurallar:** yalnızca MATCHED/DELIVERY fazları ve bayrak açıkken. Kişi başına aynı anda tek tahmin bekleyen çizim (`DRAWING_PENDING`), 24 saatte en fazla `maxPerDay` (20) çizim (`RATE_LIMITED`).
- **REST:** `GET /games/draw-guess?page&pageSize` (eşleşmedeki bütün çizimler, yeniden eskiye), `POST /games/draw-guess { answer, drawing }` → 201 `{ item }`, `GET /games/draw-guess/:id`, `POST /games/draw-guess/:id/guess { guess }` → `{ item }`.
- **Öğe:** `{ id, role: ARTIST|GUESSER, status: WAITING_GUESS|REVEALED, drawing, answer (tahmin edene tahminden önce null), guess, isCorrect, createdAt, guessedAt }`.
- **Çizim biçimi:** mantıksal tuval 400×300, `{ strokes: [{ color: "#rrggbb", size: 1–40, points: [[x, y], …] }] }`. Sınırlar: 1000 çizgi, 20.000 nokta, 200 KB JSON.
- **Canlı olaylar** (`/games`): `drawGuess:new { item }` (tahmin edene), `drawGuess:revealed { item }` (çizene). Uygulama kapalıysa push (`gameInvites`, `url: /games/draw-guess`).
- **Rapor hedefi:** `DRAW_GUESS` (tahmin eden çizimi, çizen tahmini raporlar).
- **Admin:** `GET /admin/games/draw-guess` (`userId`, `matchId` filtreleri), `GET /admin/games/draw-guess/:id`.
- ✅ Frontend: `src/games/drawGuess/`, rota `/games/draw-guess`. Tuval (pointer events, 9 renk, silgi, 3 kalınlık, geri al, temizle; noktalar tamsayı ve 15.000 ile sınırlı, 200 KB gönderimden önce kontrol ediliyor), tahmin kartı, bekleyen çizim kartı, sonuç bandı, geçmiş ve raporlama. Yeni çizim ve tahmin başka sayfadayken toast olarak çıkıyor. Admin panelinde "Çiz-tahmin çizimleri". Mock'ta bot eş çiziyor ve tahmin ediyor (`src/mocks/drawGuess.ts`).

### Oyunlar için frontend işi (büyük)

- Ortak `gamesSocket` istemcisi: chat'teki token yenileme mantığı paylaşılmalı. Ack'li olaylar için `emitWithAck` sarmalayıcısı ve hata kodu → Türkçe metin eşlemesi gerekiyor.
- ✅ Kelime yarışı frontend'e bağlandı (`src/games/wordRace/`, rota `/games/word-race`). İki mod var: eşe davet (MATCH, eş her yerde "Match'in" olarak görünüyor, takma ad gerekmiyor) ve "Yabancıyla oyna" (RANDOM, `wordRace:queue`; `NICKNAME_REQUIRED` gelince takma ad penceresi açılıyor, kaydedince arama kendiliğinden tekrar deneniyor). Eşleşmesi olmayan doğrulanmış kullanıcılar yalnızca yabancıyla oynayabiliyor. `/games` socket'i oyun açıkken uygulama genelinde bağlı (`src/games/GamesBridge.tsx`), davet her sayfada toast olarak çıkıyor.
- ✅ Takma ad: profil ayarlarında kart ve oyundaki seçim penceresi (`src/nickname/`), backend kuralları istemcide de kontrol ediliyor (küfür listesi hariç). Ortak altyapı: `src/api/socket.ts` (`createAuthedSocket`, `emitWithAck`), `src/utils/serverClock.ts`. Mock modunda bot eşle oynanabiliyor (`src/mocks/wordRace.ts`).
- Çubuk konumu için not: `wordRace:state` içindeki `pos`, `turnStartedAt` anındaki değil `serverNow` anındaki konum. Frontend formülü `pos + yön × speed × (şimdi − serverNow)` olarak uyguluyor.
- ✅ Eşle çiz-tahmin: bkz. §6.2.
- Push `url`'leri `/games/word-race` gibi yollar, rotalar buna göre adlandırılmalı.

## 7. Admin API (`/admin/*`)

Ayrı bir admin girişi var: `POST /admin/login` ayrı bir JWT döner ve istekler `Authorization: Bearer` ile gider (kullanıcı token'ından bağımsız). Admin işlemleri denetim kaydına (`/admin/audit-log`) yazılıyor.

| Alan           | Uçlar                                                                                                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Genel          | `GET /me`, `GET /overview` (sayılar), `GET /audit-log`                                                                                                                                                              |
| Özellikler     | `GET /features`, `PATCH /features/:key { enabled?, config? }` (ayar özelliğin şemasıyla doğrulanır)                                                                                                                 |
| Faz ve ayarlar | `GET/PATCH /settings`, `POST /phase`                                                                                                                                                                                |
| Kullanıcılar   | `GET /users`, `GET /users/:id`, `POST /users/:id/{suspend, unsuspend, unlock, verify-email, reset-nickname}`, `DELETE /users/:id`                                                                                   |
| Eşleşme        | `GET /matching/preview`, `POST /matching/run`, `POST /matching/reset`, `GET /matching/unmatched`, `POST /matches` (elle eşleştirme), `GET /matches`, `/matches-with-score`, `/matches/:id`, `/matches/:id/messages` |
| Raporlar       | `GET /reports`, `PATCH /reports/:id` (eşleşme raporları); `GET/PATCH /content-reports…` (içerik raporları)                                                                                                          |
| Keşif soruları | `GET/POST /questions`, `PATCH /questions/:id` (pasifleştirme dahil)                                                                                                                                                 |
| Duyurular      | `/announcements`: liste, oluştur (`dryRun` ile alıcı sayısı önizleme), `PATCH /:id` (yalnızca zamanlanmış), `POST /:id/cancel`, `POST /:id/archive`                                                                 |
| E-posta        | `POST /emails` (toplu)                                                                                                                                                                                              |
| Oyunlar        | `/games/topics` (konu + kelime listesi CRUD), `/games/word-race`, `/games/draw-chain` (oyun listeleri ve kayıtlar)                                                                                                  |
| İstatistik     | `GET /statistics`                                                                                                                                                                                                   |

**Frontend:** ✅ Admin paneli bu repoda, `/admin/:section` rotasında (`src/admin/`, ayrı chunk, PWA önbelleğine alınmıyor). `place` dışındaki bütün uçları karşılıyor: genel bakış, tarihler ve faz, özellikler, kullanıcılar (filtre, askı, kilit, e-posta doğrulama, takma ad sıfırlama, silme), eşleştirme (önizleme, çalıştırma, eşleşmeyenler, elle eşleştirme), eşleşmeler ve mesajlar, eşleşme ve içerik raporları, keşif soruları, duyurular, toplu mail, oyun konuları ve kelimeler, oyun kayıtları, istatistik, işlem kaydı.

- **Giriş:** panel admin API'nin kendi girişini kullanıyor (`POST /admin/login`, sunucudaki tek admin hesabı); token sessionStorage'da, 401/403'te düşüyor.
- **Buton kimde görünür:** ana sayfanın sol üst köşesindeki buton `user.isAdmin === true` ya da e-postası `VITE_ADMIN_EMAILS` (virgülle ayrılmış) listesinde olan hesaplarda çıkıyor. Backend'de kullanıcı hesabına bağlı admin rolü henüz yok; bu yalnızca butonu gizliyor, asıl koruma admin girişi.
- **Mock:** `npm run dev:mock`'ta seed hesap admin sayılıyor; admin girişi `src/mocks/admin.ts`'deki test hesabıyla.
- Kelime yarışının çalışması için admin'in en az bir aktif konu tanımlamış olması gerekiyor (yoksa `NO_TOPIC_AVAILABLE`). Konular panelin "Oyunlar" bölümünden ekleniyor.

## 8. Frontend için ortak altyapı işleri

Bu özelliklerin hepsinden önce yapılması mantıklı olan işler:

1. **`useFeatures()`**: menü, rota ve boş durum kararları için.
2. **Socket altyapısı**: `src/api/chat.ts`'deki bağlantı ve token yenileme mantığını namespace'ten bağımsız bir yardımcıya çıkarmak (`/chat`, `/games`). Ack'li olaylar için `{ ok } | { error }` sarmalayıcısı.
3. **Hata kataloğu**: `src/api/errorMessages.ts`'e bu rapordaki yeni kodların Türkçe karşılıkları. Oyun kodları sayfa bazında `byCode` ile verilmeli.
4. **Takma ad**: ayar ekranı ve `NICKNAME_REQUIRED` modalı.
5. ✅ **`ReportDialog`**: içerik raporu için ortak bileşen.
6. **Sunucu saati farkı**: `serverNow` ile hesaplanan küçük bir yardımcı (oyun zamanlayıcıları için).

## 9. Önerilen sıra

| Sıra | İş                                      | Neden                                                         |
| ---- | --------------------------------------- | ------------------------------------------------------------- |
| 1    | `useFeatures` + push'u bayrağa bağlamak | Hepsinin ön koşulu, küçük                                     |
| 2    | Duyurular sayfası                       | Küçük; admin hemen kullanabilir, push `url`'i buraya açılıyor |
| 3    | Takma ad + `ReportDialog`               | Oyunların ön koşulu                                           |
| 4    | Kelime yarışı                           | Eşleşmeden sonra açılıyor; eşle etkileşim                     |
| 5    | ✅ Eşle çiz-tahmin (#18)                | Çizim zincirinin yerine; tuval + REST                         |
