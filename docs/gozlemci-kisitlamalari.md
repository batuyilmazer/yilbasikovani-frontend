# Gözlemcilere kapatılanlar (frontend)

Gözlemci paneli açtığında aşağıdakileri artık göremiyor. Ana admin hepsini görmeye devam ediyor.

## Tamamen gizlenen sekmeler

Bu sekmeler menüde yok. Adresi elle yazınca (ör. `/admin/audit-log`) Genel bakış'a yönlendiriliyor.

| Sekme           | Adres                  |
| --------------- | ---------------------- |
| Özellikler      | `/admin/features`      |
| Keşif soruları  | `/admin/questions`     |
| Duyurular       | `/admin/announcements` |
| Toplu mail      | `/admin/emails`        |
| İşlem kaydı     | `/admin/audit-log`     |
| İnaktif kişiler | `/admin/inactivity`    |

Dosya: `src/admin/AdminPage.tsx` (`OBSERVER_HIDDEN`)

## Kullanıcılar

- **Kişi ayrıntısı açılmıyor.** Listede satıra ya da e-postaya tıklamak bir şey yapmıyor. Görünmeyenler: ad, takma ad, bölüm, cinsiyet, hobiler, kayıt tarihi, son giriş, hatalı giriş sayısı, askı bilgisi.
- **"Tüm kayıt" JSON'u görünmüyor** (eşleşmeler ve oturumlar). Ayrıntı paneliyle birlikte kalktı.
- Gözlemciler listesindeki e-postalar da ayrıntı açmıyor, düz metin olarak görünüyor.
- Listede kalanlar: e-posta, ad, durum rozetleri, kayıt tarihi ve filtreler.

Dosya: `src/admin/sections/UsersSection.tsx`

## İçerik raporları

- "Bildirilen kullanıcıyı aç" ve "bildireni aç" linkleri kaldırıldı. Bu linkler kişi ayrıntısını açıyordu.

Dosya: `src/admin/sections/ContentReportsSection.tsx`

## Eşleşmeler (mesajlar)

- **Mesajların içeriği görünmüyor.** Eşleşme ayrıntısındaki "Mesajlar" listesi (içerik, gönderen, zaman) yok.
- **Mesaj sayısı görünmüyor.** Listedeki "Mesaj / rapor" sütunu artık yalnızca "Rapor" sayısını gösteriyor.
- Eşleşme kaydı JSON'undan mesaj sayısı (`_count.messages`) çıkarıldı.

Dosya: `src/admin/sections/MatchesSection.tsx`

## Genel bakış

- "Mesaj" toplam sayısı kartı kaldırıldı, JSON görünümünden `messages` alanı da çıkarıldı. Bunun nedeni, başkalarının mesajlarıyla ilgili hiçbir bilginin görünmemesi.

Dosya: `src/admin/sections/OverviewSection.tsx`

## Eşleştirme

- Eşleştirmeyi çalıştırma, sıfırlama ve elle eşleştirme gözlemciye zaten gösterilmiyordu. Değişiklik gerekmedi; mock'ta tekrar kontrol edildi.
- **Eşleştirme önizlemesi görünmüyor.** Kart tamamen gizlendi: gözlemci önizleme çalıştıramıyor, son önizlemeyi de göremiyor. Kart yalnızca ana admine görünüyor (2026-12-13'te açıldı).
- **Match kilitleri (önceden belirlenen eşleşmeler, K-026) görünmüyor:**
  - "Önceden belirlenen eşleşmeler" bölümü tamamen gizlendi.
  - Eşleşmeler listesinde (puana göre) "Önceden belirlendi" rozeti görünmüyor. Eşleşme kaydı JSON'undan `preset` alanı çıkarıldı.
- Gözlemci hâlâ şunları görüyor: kendi "eşleştirmeye katılım" tercihi ve eşleşmemiş uygun katılımcılar listesi (seçim kutuları yok).

Dosyalar: `src/admin/sections/MatchingSection.tsx`, `src/admin/sections/MatchesSection.tsx`, `src/admin/ui.tsx` (`ScoreBadge`)

## Gözlemcinin yapabildikleri

Gözlemci eşleşme ve içerik raporlarını ana admin gibi işleyebiliyor (backend #32, frontend #40):

- Raporun durumunu ve admin notunu değiştirebilir.
- Rapordaki kişiyi "Askıya al" ile askıya alabilir. Takma ad raporlarında "Takma adı sıfırla" da var. İkisi de sebep ister; açık rapor işlemden sonra kendiliğinden "Çözüldü" olur.
- Sohbet raporlarında yalnızca bildirilen mesajları görür. Bu sistemden önce açılmış raporlarda mesaj yerine bir not çıkar.

Dosyalar: `src/admin/ReportReview.tsx`, `src/admin/sections/MatchReportsSection.tsx`, `src/admin/sections/ContentReportsSection.tsx`

## Not: backend

Backend #31 ile kapatılanlar (2026-12-14'te master'a girdi):

- Gözlemciye `403 ADMIN_FORBIDDEN_FOR_OBSERVER` dönen uçlar: `GET /admin/users/:id`, `GET /admin/matches/:id/messages`, `GET /admin/audit-log`, `GET /admin/features`, `GET /admin/questions`, `GET /admin/announcements`, `GET /admin/matching/presets`, `GET /admin/inactivity` (backend #43).
- Mesaj sayısı, mesaj içeriği ve `preset` alanları gözlemciye giden cevaplarda yok.

Hâlâ açık olanlar: `GET /admin/matching/preview` ve `GET /admin/matching/preview/latest`. Gözlemciye `preset` bilgisi olmadan cevap dönüyorlar, yani kimin kiminle eşleşeceği gözlemci token'ıyla alınabiliyor. Kart arayüzde gizli.
