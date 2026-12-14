# Gözlemci erişimi: kapatılacak uçlar ve rapor işlemleri

> Durum (2026-12-14): Backend #31 ve #32 ile master'a girdi. Aşağısı isteğin ilk halidir; güncel durum ve hâlâ açık olanlar [../gozlemci-kisitlamalari.md](../gozlemci-kisitlamalari.md) içinde.

Gözlemci, admin panelini kendi kullanıcı hesabıyla ve salt okunur açan kişi (K-025). Frontend gözlemciye birçok bölümü artık göstermiyor; ne gizlendiğinin listesi [../gozlemci-kisitlamalari.md](../gozlemci-kisitlamalari.md) içinde. Ancak backend bugün gözlemciye bütün `GET /admin/*` uçlarını açık tutuyor, yani gizlenen veri gözlemci token'ıyla hâlâ alınabiliyor. Bu belge iki şeyi istiyor:

1. Gözlemciye kapanması gereken uçlar ve alanlar.
2. Gözlemcinin raporları işleyebilmesi: yetkiler, yeni uçlar ve sohbet raporları için "yalnızca bildirilen mesajlar" sistemi.

Aşağıda "gözlemci" denen her yerde kontrol aynı: admin token'ının rolü `observer` (`GET /admin/me` → `admin.role`).

## 1. Gözlemciye kapanacak uçlar

Gözlemci bu uçlara istek atınca `403 ADMIN_FORBIDDEN_FOR_OBSERVER` dönmeli. Kod adı önerimiz bu; farklı bir kod seçilirse frontend'e bildirin. Ana admin için hiçbir şey değişmiyor.

| Uç                                   | Neden                                                  |
| ------------------------------------ | ------------------------------------------------------ |
| `GET /admin/users/:id`               | Kişi ayrıntısı ve ham kayıt (eşleşmeler, oturumlar)    |
| `GET /admin/matches/:id/messages`    | Çiftlerin mesaj içerikleri                             |
| `GET /admin/matching/presets`        | Match kilitleri (önceden belirlenen eşleşmeler, K-026) |
| `GET /admin/matching/preview`        | Eşleştirme önizlemesi: kimin kiminle eşleşeceği        |
| `GET /admin/matching/preview/latest` | Kayıtlı son önizleme (aynı veri)                       |
| `GET /admin/audit-log`               | İşlem kaydı                                            |
| `GET /admin/features`                | Özellik bayrakları ve ayarları                         |
| `GET /admin/questions`               | Keşif soruları                                         |
| `GET /admin/announcements`           | Duyurular                                              |

`POST /admin/emails` (toplu mail) zaten bir yazma ucu olduğu için gözlemciye kapalı; değişiklik gerekmiyor.

## 2. Gözlemciye giden cevaplardan çıkarılacak alanlar

Bu uçlar gözlemciye açık kalıyor, ama cevaplardan şu alanlar çıkarılmalı. Alan ya hiç gönderilmemeli ya da `null` olmalı; frontend iki durumu da kaldırıyor.

| Uç                                             | Çıkarılacak alan                 |
| ---------------------------------------------- | -------------------------------- |
| `GET /admin/overview`                          | `messages` (toplam mesaj sayısı) |
| `GET /admin/matches`, `GET /admin/matches/:id` | `_count.messages`, `preset`      |
| `GET /admin/matches-with-score`                | `preset`                         |

`GET /admin/matches/:id` cevabındaki gömülü raporlarda veya başka bir yerde mesaj içeriği varsa (ör. `messages`, `lastMessage`), onlar da gözlemciye gitmemeli.

## 3. Gözlemcinin raporları işlemesi

Gözlemci hem eşleşme raporlarını (`/admin/reports`) hem içerik raporlarını (`/admin/content-reports`) okuyup işleyebilecek. Bugün her yazma isteği `403 ADMIN_READ_ONLY` alıyor; K-025'teki tek istisna gözlemcinin kendi eşleştirme tercihi.

### 3.1 Durum ve not: mevcut uçlar gözlemciye açılsın

K-025 istisna listesine eklenecek uçlar:

- `PATCH /admin/reports/:id` → `{ status?, adminNote? }`
- `PATCH /admin/content-reports/:id` → `{ status?, adminNote? }`

Body ve cevap aynı kalıyor.

### 3.2 Rapor üzerinden işlem (yeni uç)

Bugün takma ad sıfırlama ve askıya alma kişi sayfasından yapılıyor (`POST /admin/users/:id/reset-nickname`, `POST /admin/users/:id/suspend`). Gözlemci kişi sayfasını artık göremiyor. Bu uçları gözlemciye açmak da ona herkes üzerinde yetki verirdi. Bu yüzden işlemin rapora bağlı olmasını istiyoruz: gözlemci yalnızca bir raporun hedefindeki kişiye, o rapor üzerinden işlem yapabilsin.

```
POST /admin/content-reports/:id/actions
{ "action": "RESET_NICKNAME" | "SUSPEND", "reason": "..." }

POST /admin/reports/:id/actions
{ "action": "SUSPEND", "reason": "..." }
```

- Hedef kişi:
  - İçerik raporunda `targetUserId`.
  - Eşleşme raporunda bildirilen taraf, yani eşleşmenin bildiren olmayan tarafı.
- `RESET_NICKNAME` yalnızca `targetType: "NICKNAME"` için geçerli. Diğer türlerde `400 ACTION_NOT_ALLOWED` dönmeli.
- `reason` zorunlu, en fazla 500 karakter. Mevcut `suspend` ve `reset-nickname` uçlarıyla aynı kuralları izliyor.
- Cevap: `{ report, user: { id, isSuspended, nickname } }`. Kullanıcı nesnesi bu üç alandan fazlasını taşımamalı, çünkü gözlemci ayrıntıyı göremiyor.
- Ana admin de bu uçları kullanabilir.
- İşlem bitince raporun durumu kendiliğinden `RESOLVED` olmalı mı? Bu bir öneri; karar backend'in.

### 3.3 İşlem kaydı

Gözlemcinin her işlemi işlem kaydına kendi e-postasıyla yazılmalı (`adminEmail`). Örnek eylem adları: `report.update`, `report.action.suspend`, `contentReport.action.resetNickname`. Gözlemci işlem kaydını göremiyor; kayıt ana admin içindir.

## 4. Sohbet raporları: yalnızca bildirilen mesajlar

**Karar:** Bir sohbet raporlandığında bildirilen mesajlar rapora kopyalanır. Gözlemci yalnızca bu kopyayı görür; sohbetin geri kalanı ona her zaman kapalıdır (`GET /admin/matches/:id/messages` kapalı).

### 4.1 Rapor gönderme: `POST /match/report`

Kullanıcı raporlarken sohbetten hangi mesajları bildirdiğini seçer.

```json
{
  "scope": "CHAT",
  "messageIds": ["msg_1", "msg_2"],
  "description": "..."
}
```

- `messageIds`:
  - `scope: "CHAT"` için zorunlu: en az 1, en fazla 20 mesaj.
  - Mesajlar bu eşleşmeye ait olmalı ve karşı tarafın mesajları olmalı. Kişi kendi mesajını bildiremez.
  - Kurala uymayan id'de `400 INVALID_REPORTED_MESSAGES` dönmeli.
- `scope: "QUESTIONS"` için alan yok sayılır.
- Backend, rapor oluşturulduğu anda seçilen mesajların bir **kopyasını** rapora yazar: `id`, `senderId`, `content`, `createdAt`. Kopya sonradan değişmez. Mesaj silinse ya da düzenlense bile rapordaki kopya kalır.

### 4.2 Admin tarafı: `GET /admin/reports`

Her eşleşme raporunda yeni alan:

```json
{
  "reportedMessages": [
    {
      "id": "msg_1",
      "senderId": "user_b",
      "content": "...",
      "createdAt": "2026-12-20T18:03:00.000Z"
    }
  ]
}
```

- `scope: "CHAT"` için dolu, `QUESTIONS` için boş dizi. Bu sistemden önce açılmış raporlarda da boş dizi.
- Ana admin ve gözlemci aynı alanı görür. Ana admin isterse sohbetin tamamına `GET /admin/matches/:id/messages` ile bakmaya devam edebilir.
- Gözlemciye giden rapor nesnesinde başka hiçbir mesaj verisi olmamalı. Örneğin gömülü `match` içinde `messages` ya da `_count.messages` olmamalı.

### 4.3 Eski raporlar

Bu sistemden önce açılmış sohbet raporlarında kopya yok. Gözlemci bu raporların durumunu ve notunu değiştirebilir, ama mesaj göremez. Frontend bu durumda "Bu rapor bildirilen mesajlar olmadan açılmış" notunu gösterecek.

## 5. Frontend'in yapacakları (backend hazır olunca)

- **Admin paneli:** Raporlarda durum ve not formu gözlemciye açılacak. İçerik raporlarına "Takma adı sıfırla" ve "Askıya al" butonları gelecek. Eşleşme raporlarında `reportedMessages` gösterilecek.
- **Uygulama:** Kullanıcının sohbetten mesaj seçip raporlayabileceği bir ekran yapılacak. Bugün uygulamada sohbet raporu gönderen bir ekran yok; `POST /match/report` frontend'de hiç çağrılmıyor.
- **Hata kodları:** `ADMIN_FORBIDDEN_FOR_OBSERVER`, `ACTION_NOT_ALLOWED` ve `INVALID_REPORTED_MESSAGES` için Türkçe metinler eklenecek.
