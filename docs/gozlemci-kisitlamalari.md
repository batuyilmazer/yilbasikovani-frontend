# Gözlemcilere kapatılanlar (frontend)

Gözlemci (salt okunur admin) paneli açtığında aşağıdakileri artık göremiyor. Ana admin hepsini görmeye devam ediyor.

## Tamamen gizlenen sekmeler

Bu sekmeler menüde yok. Adresi elle yazınca (ör. `/admin/audit-log`) Genel bakış'a yönlendiriliyor.

| Sekme          | Adres                  |
| -------------- | ---------------------- |
| Özellikler     | `/admin/features`      |
| Keşif soruları | `/admin/questions`     |
| Duyurular      | `/admin/announcements` |
| Toplu mail     | `/admin/emails`        |
| İşlem kaydı    | `/admin/audit-log`     |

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
- **Match kilitleri (önceden belirlenen eşleşmeler, K-026) görünmüyor:**
  - "Önceden belirlenen eşleşmeler" bölümü tamamen gizlendi.
  - Önizlemede "N önceden belirlenen" sayısı, "önceden belirlenen kayıt atlandı" uyarısı ve çiftlerdeki "Önceden belirlendi" rozeti görünmüyor. Önizleme JSON'undan `presetPairCount`, `skippedPresetIds` ve çiftlerin `preset` alanı çıkarıldı.
  - Eşleşmeler listesinde (puana göre) "Önceden belirlendi" rozeti görünmüyor. Eşleşme kaydı JSON'undan `preset` alanı çıkarıldı.
- Gözlemci hâlâ şunları görüyor: kendi "eşleştirmeye katılım" tercihi, önizleme (kilitler olmadan) ve eşleşmemiş uygun katılımcılar listesi (seçim kutuları yok).

Dosyalar: `src/admin/sections/MatchingSection.tsx`, `src/admin/sections/MatchesSection.tsx`, `src/admin/ui.tsx` (`ScoreBadge`)

## Not: backend

Bunlar yalnızca arayüzde kapatıldı. Backend (K-025) gözlemciye bütün GET uçlarını açık tutuyor. Gözlemcinin token'ıyla şu istekler hâlâ cevap döner: `GET /admin/users/:id`, `GET /admin/matches/:id/messages`, `GET /admin/audit-log`, `GET /admin/features`, `GET /admin/questions`, `GET /admin/announcements`, `GET /admin/matching/presets`. Tam koruma için bu uçların backend'de de gözlemciye kapatılması gerekiyor.
