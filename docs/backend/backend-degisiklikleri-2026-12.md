# Backend değişiklikleri (Aralık 2026): frontend için özet

Kaynak: [`arcaerdogar/itu-secretsanta-backend`](https://github.com/arcaerdogar/itu-secretsanta-backend), **`agent/P0-01-test-infra`** dalı. 30 Kasım–4 Aralık 2026 arasında 72 commit, 198 dosya, yaklaşık +15.900 / −1.300 satır.
`master` 22 Aralık 2025'ten beri değişmedi. Tüm yeni iş bu dalda; frontend `main`'iyle birlikte yayına çıkacak.

Commit'ler faz numaralı: P0 altyapı/test, P1 güvenlik, P2 testler, P3 hata düzeltmeleri, P4 admin paneli, P5 yeni özellikler.

---

## 1. Soru ve hobi güncellemesi backend'de **yok**

`1-kayit-sorulari.pdf` ve `2-kesif-sorulari.pdf`'teki yeni liste ne backend'de ne frontend'de uygulanmış. Backend hâlâ eski seti doğruluyor:

| Konu                                 | Backend'de şu an                                        | PDF'teki yeni hâli                                                   |
| ------------------------------------ | ------------------------------------------------------- | -------------------------------------------------------------------- |
| Hobi sayısı                          | 50 kod (`A-Z`, `a-x`)                                   | 80 hobi, 9 kategori, etiketler (#spor, #outdoor…)                    |
| Hobi seçimi                          | **Tam 5**, farklı                                       | **3–7**                                                              |
| `matchSignature`                     | Sabit 15 karakter: 5 hobi + 10 cevap                    | Değişken uzunluk gerekecek                                           |
| Tek seçimli soruların seçenek sayısı | `[4,5,6,4,5,6,6,5,6,5]`                                 | `[5,5,6,4,5,6,6,5,5,5]` (S2'ye Beşiktaş eklendi, S10 6'dan 5'e indi) |
| S6 / S8 / S10 / S11 seçenekleri      | Eski hâli (Med Börek, Fatih Terim, SAL…)                | Yeni mekânlar, hamam böceği görselleri                               |
| S12 "kaçınılacaklar" (serbest metin) | Alan yok                                                | Eşleşmede kullanılmaz, yalnızca eşe gösterilir                       |
| Keşif soruları                       | 28 eski soru (seed'de "2025" geçiyor, kopyalar duruyor) | 32 soru: 27 serbest metin + 5 iki seçenekli                          |
| Keşif sorusu tipi                    | Yalnızca `{ id, text, createdAt }`                      | Seçenekli sorular için `type` / `options` gerekiyor                  |

İlgili backend dosyaları: `src/modules/matching/signature.ts`, `src/utils/scoreCalculator.ts`, `prisma/discovery_questions_seed.ts`.

`signature.ts`'deki yoruma göre bu format frontend'in `2311821` commit'ini birebir kopyalıyor ve "frontend'de soru değişirse burası da güncellenir" diyor. Yani backend frontend'in yeni formatı tanımlamasını bekliyor. Yeni soru setini uygulamak için iki tarafın şunlarda anlaşması gerekiyor:

1. **Yeni imza formatı.** 80 hobi tek karakterlik `A-Za-x` alfabesine sığmıyor. 3–7 seçim de sabit uzunluğu bozuyor. Seçenekler: hobileri ayrı bir dizi alanında göndermek (`interests: string[]` gibi), ya da uzunluk önekli bir imza.
2. **Skor hesaplayıcı.** Şu an "5 hobiden kaç tanesi ortak" diye sayıyor. 3–7 seçimde oransal bir ölçü (Jaccard gibi) ve PDF'teki "ortak hobi yoksa etiketlere bak" kuralı gerekecek.
3. **S12 alanı.** `Participant` modeline isteğe bağlı bir metin alanı. `GET /match` bunu eşe döndürmeli.
4. **Keşif sorusu tipi.** `DiscoveryQuestion` modeline `type` (`TEXT` / `CHOICE`) ve `options` eklenmeli. Seed 32 soruyla yenilenmeli. Seed tüm cevapları siliyor ve yalnızca `REGISTRATION_OPEN` ya da `REGISTRATION_CLOSED` fazında çalışıyor.

> ⚠️ Backend kayıtta imzayı artık **içerik olarak** doğruluyor (P3-02). Frontend yeni listeyi backend'den önce yayına alırsa her kayıt `400 VALIDATION_ERROR` ile reddedilir. İki taraf birlikte çıkmalı.

---

## 2. Frontend'i hemen etkileyen (kıran) değişiklikler

### 2.1 Chat socket'i `/chat` namespace'ine taşındı ✅

- Varsayılan namespace (`/`) bağlantıyı `NAMESPACE_REQUIRED` ile **reddediyor**. Şu anki `io(API_BASE_URL, …)` çağrısı (`src/api/chat.ts`) bu dal yayına girince çalışmayacak. Doğrusu `io(`${API_BASE_URL}/chat`, …)`.
- Kimlik doğrulama artık handshake sırasında yapılıyor. Reddedilen bağlantı `connect_error` alıyor ve kod `err.data = { code, message }` içinde geliyor. Kodlar: `NO_ACCESS_TOKEN`, `UNAUTHORIZED`, `ACCOUNT_SUSPENDED`, `PHASE_NOT_OPEN`, `GLOBAL_SETTINGS_NOT_SET`, `PARTICIPANT_NOT_FOUND`, `MATCH_NOT_FOUND`.
- Bağlantı kurulunca hâlâ `joinedRoom {matchId}` geliyor. Olay hataları `error {code, message}` olarak geliyor.
- `src/api/chat.ts`'teki "backend her handshake'i kabul edip sonra `error` gönderiyor" varsayımı artık doğru değil. Yenile-ve-tekrar-bağlan mantığı `connect_error.data.code`'a bakmalı.
- Her mesajda faz, askı ve hız sınırı kontrol ediliyor. Mesaj önce trim ediliyor; yalnızca boşluktan oluşan mesaj reddediliyor.

### 2.2 Hata gövdesi tek biçime indi

- Her hata artık `{ error: KOD, message, details? }` biçiminde dönüyor. Büyük harfli `Error` anahtarı kalktı.
- Ters verilen `(code, message)` argümanları düzeltildi (P1-01). `normalizeErrorPayload`'daki yer değiştirme ve küçük harf geçici çözümleri zararsız, ama artık gereksiz.
- Bozuk JSON gövdesi `400 BAD_REQUEST`, çok büyük gövde `413 PAYLOAD_TOO_LARGE` dönüyor.

### 2.3 Yeni ya da değişen hata kodları

| Kod                      | HTTP                  | Nerede                                                                             |
| ------------------------ | --------------------- | ---------------------------------------------------------------------------------- |
| `RATE_LIMITED`           | 429                   | Login, kayıt, doğrulama maili (kullanıcı başına 15 dk'da 3), şifre sıfırlama maili |
| `ACCOUNT_LOCKED`         | 403                   | 5 yanlış şifreden sonra 15 dk kilit                                                |
| `ACCOUNT_SUSPENDED`      | 403                   | Login, REST, socket                                                                |
| `EMAIL_ALREADY_VERIFIED` | 409                   | Doğrulanmış hesapla `POST /auth/2fa` çağrılınca                                    |
| `ANSWER_ALREADY_EXISTS`  | **409** (önceden 400) | Keşif sorusu                                                                       |
| `REPORT_ALREADY_EXISTS`  | 409                   | Aynı kapsamda ikinci eşleşme raporu                                                |
| `FEATURE_DISABLED`       | 404                   | Bayrağı kapalı özellik (bkz. §3.1)                                                 |

Keşif cevabı artık boş olamıyor ve en fazla 1000 karakter olabiliyor.

429'larda bekleme süresi hem `Retry-After` header'ında (CORS ile açık) hem gövdedeki `details.retryAfterSec`'te geliyor (backend #17, `3a56e7e`). ✅ Frontend önce header'ı okuyor, yoksa gövdeye düşüyor; mesaj "Lütfen N dakika sonra tekrar dene" oluyor.

### 2.4 Kimlik doğrulama davranışı

- **Doğrulama maili kayıtta otomatik gidiyor** (P3-12). Frontend kayıttan hemen sonra `requestVerificationEmail()` çağırırsa ikinci bir mail gider ve 3'lük kotadan biri harcanır.
- Doğrulanmamış hesaplar **30 dakika** sonra siliniyor.
- Refresh token rotasyonu var. Çok sekmede aynı anda yapılan refresh için kısa bir tolerans penceresi var; bu durumda yeni cookie set edilmiyor. Eski bir refresh token tekrar kullanılırsa tüm oturumlar iptal ediliyor.
- Logout-all, şifre sıfırlama ve hesap silme açık access token'ları da geçersiz kılıyor. Sonraki istek 401 dönüyor.
- `POST /auth/reset-password-2fa` hesap olsun olmasın aynı mesajı dönüyor (e-posta keşfi engellendi).
- `GET /me` artık yalnızca aktif oturumları dönüyor: en yeni önce, en fazla 20.

---

## 3. Yeni özellikler (frontend'de karşılığı yok)

### 3.1 Özellik bayrakları: `GET /features` (giriş gerekmez)

```json
{
  "features": {
    "push": { "available": true },
    "announcements": { "available": false, "code": "FEATURE_DISABLED" }
  }
}
```

Anahtarlar: `push`, `announcements`, `place` (ölü kod, bkz. §3.7), `game.wordRace`, `game.drawChain`. Hepsi varsayılan olarak kapalı ve admin panelinden açılıyor. Oyunlar yalnızca `MATCHED_PHASE` ve `DELIVERY_AND_CHAT_PHASE` fazlarında kullanılabiliyor.
✅ Frontend `VITE_PUSH_ENABLED` derleme bayrağı yerine artık bunu kullanıyor (`src/status/serverFeatures.ts`).

### 3.2 Web Push: kısmen bizim istediğimiz sözleşme (`live-updates.md` §4)

- `GET /push/vapid-public-key`, `POST /push/subscriptions` (201 `{subscription}`), `DELETE /push/subscriptions` (204). Yollar ve gövde bizim önerimizle aynı. POST'ta `endpoint` https olmalı.
- **Payload `type` değerleri farklı:**

  | Bizim beklediğimiz                                                  | Backend'in gönderdiği                                                    |
  | ------------------------------------------------------------------- | ------------------------------------------------------------------------ |
  | `PHASE_CHANGED`, `NEW_MESSAGE`, `NEW_QUESTION`, `QUESTION_ANSWERED` | `matchReady`, `chatOpened`, `newMessage`, `announcements`, `gameInvites` |

  ✅ Frontend backend'in türlerine, tag'lerine ve `/match` rotasına uyarlandı. Tercihler Profil Ayarları'nda. Ek bildirim önerileri: backend issue #15.

- Gönderilenler: `MATCHED_PHASE` → eşleşmen hazır (`url: "/match"`), `DELIVERY_AND_CHAT_PHASE` → sohbet açıldı (`/chat`), çevrimdışı alıcıya yeni mesaj (5 dakikada bir, içerik koyulmuyor). Tag'ler: `match-ready`, `chat-opened`, `new-message`.
- **Gönderilmeyenler:** `REGISTRATION_CLOSED` ve `OVER` bildirimleri, keşif sorusu bildirimleri, `badgeCount`.
- ✅ URL ve tag farkı giderildi: frontend rotası artık `/match` (`/match-profile` yönlendiriliyor), yerel bildirimler backend'in tag'lerini kullanıyor.
- Bildirim tercihleri: `GET` ve `PATCH /me/notification-preferences`. Alanlar: `{ announcements, matchReady, chatOpened, newMessage, gameInvites }`, hepsi boolean ve varsayılan olarak açık.

### 3.3 Canlı socket olayları (`live-updates.md` §5): ✅ backend #16

Backend `/live` namespace'ini ekledi (`586daa9`, `live` bayrağı). ✅ Frontend bağlanıyor ve olayları sayfaların yenileme sinyallerine çeviriyor; ayrıntı `live-updates.md` §5. Deploy'da admin'in `live` bayrağını açması gerekiyor.

### 3.4 Duyurular: `GET /announcements?page&pageSize`

Kullanıcının uygulama içi duyuruları, sayfalı ve yeniden eskiye. `announcements` bayrağına bağlı. Duyurular push ve e-posta kanallarıyla da gidebiliyor.

### 3.5 Takma ad: `PATCH /me/nickname { nickname }`

3–20 karakter; harf, rakam ve `_ . -` kullanılabilir. Büyük/küçük harf duyarsız benzersiz. Küfür, ayrılmış adlar ve kullanıcının kendi adı/soyadı yasak.
Hata kodları: `NICKNAME_NOT_ALLOWED` (400), `NICKNAME_TAKEN` (409), `NICKNAME_REQUIRED` (409, oyunlarda).

### 3.6 İçerik raporu: `POST /reports { targetType, targetId, reason, description?, context? }`

Takma ad ve oyun içeriği için. Eşleşme raporu (`/match/report`) ayrı ve hâlâ duruyor.

### 3.7 İTÜPlace: REST `/place/*` ve socket `/place` (kullanılmayacak)

**Son üründe yok: backend'de ölü kod.** Frontend karşılığı yapılmayacak; `place` bayrağı kapalı kalmalı.

### 3.8 Oyunlar: socket `/games`, REST `/games/*`

- **Kelime yarışı:** eşle ya da lobiden rastgele biriyle, konu bazlı kelime listesi. Davet, kabul ve geçmiş var.
- **Çizim zinciri:** 3–8 kişilik oda kodu. Yaz, çiz, tarif et turları ve sonda gösterim.
- İstemci olayları ack ile cevaplanıyor: `{ ok: true, … }` ya da `{ error }`.

### 3.9 Admin paneli API'si (`/admin/*`)

Kullanıcı askıya alma, faz geçişleri, eşleştirme önizleme/çalıştırma/manuel eşleştirme, rapor işleme, keşif sorusu yönetimi (pasifleştirme), toplu e-posta, duyurular, özellik bayrakları, oyun moderasyonu, (ölü) place moderasyonu, denetim kaydı.
Kullanıcı arayüzünü etkilemiyor. Bir admin arayüzü yapılacaksa bu ayrı bir iş.

#12/#13 ile eşleştirmeyle ilgili admin uçları değişti (backend `d1039cc`). ✅ Admin paneli uyarlandı:

- `GET /admin/matches-with-blend` kalktı. Yerine `GET /admin/matches-with-score?lowScore=true|false` geldi: `{ score, lowScore, matchingRunId, createdAt }`. Sıralama puana göre azalan, puansızlar sonda.
- `score` yüzde değil, puan: `10 × ortak hobi + 6 × etiket kosinüsü + 3 × ağırlıklı aynı cevap`. `LOW_SCORE` (3) altı "Düşük" diye işaretleniyor. `/matches` ve `/matches/:id` da `score` ile `matchingRunId` dönüyor.
- `GET /admin/matching/preview`: `nicheCodes` ve `blend` kalktı. Yerine `score { average, min, max }`, `suggestedPair`, `zeroCommonHobbyPairs` ve `lowScorePairs` geldi. `solo` artık `{ userId, firstName, lastName, email }`.
- `POST /admin/matching/run` cevabına `matchingRunId` ve `seed` eklendi. Yeni hata kodu: `POOL_CHANGED`.
- Yeni uç: `POST /admin/matching/reset { confirmation: "Eşleşmeleri sil" }`. Yalnızca `REGISTRATION_CLOSED` fazında çalışıyor ve `{ deletedMatches, discardedRuns }` dönüyor.
- `matchSignature` admin cevaplarından kalktı. Kullanıcı listesi ve `/matching/unmatched` artık `interests` dönüyor, kullanıcı filtresi `interests=a,b` (hasSome). İstatistiklerde `area` hobi key'i, `answer` 1 tabanlı seçenek numarası.
- Dikkat: `getUserById`, `giftAvoidance`'ı admin'den gizliyor. Ama `GET /admin/matches/:id` katılımcıların tüm alanlarını döndüğü için `giftAvoidance` orada görünüyor. Backend'de tutarsızlık var.

---

## 4. Mevcut endpoint'lerde değişmeyenler

- `GET /status` ve `/status/statistics`: cevap biçimi aynı.
- `GET /match`: #13 (`d1039cc`) `blend` ve `matchSignature`'ı kaldırdı. Yerine `matchedParticipant.interests`, `giftAvoidance` ve `common { hobbies, tags }` geldi. Yeni puan yalnızca admin'e açık ve yüzde değil. ✅ Frontend `blend` gelmezse skor kutusunu gizliyor. `common` tiplendi ama bilerek gösterilmiyor (Aralık 2026 kararı).
- `GET /questions`: biçim aynı. Yalnızca aktif sorular dönüyor, oluşturulma tarihine göre sıralı.
- `GET /chat/messages`: biçim aynı.
- Eşleştirme yalnızca e-postası doğrulanmış ve askıda olmayan katılımcıları alıyor.

---

## 5. Frontend için önerilen iş sırası

1. **Chat'i `/chat` namespace'ine geçir.** `connect_error.data.code` ile hata yönetimini kur ve mock socket'i güncelle. Kıran değişiklik bu; dal yayına girdiği anda chat bozulur.
2. **Hata kodlarını ekle:** `RATE_LIMITED`, `ACCOUNT_LOCKED`, `ACCOUNT_SUSPENDED`, `EMAIL_ALREADY_VERIFIED`. Kayıttan sonra otomatik doğrulama maili isteğini kaldır. MSW mock'larını yeni hata gövdesine uydur.
3. ✅ **Push'u backend'in türlerine uydur.** `VITE_PUSH_ENABLED` yerine `/features`, bildirim tercihleri `/me/notification-preferences`'a bağlı.
4. **Yeni soru seti:** önce imza formatı, S12 alanı ve keşif sorusu tipi için backend'le sözleşmeyi yaz (`docs/backend/` altına), sonra iki taraf birlikte uygulasın.
5. Duyurular, takma ad ve oyunlar: ürün kararına göre sonraki iterasyonlar.
