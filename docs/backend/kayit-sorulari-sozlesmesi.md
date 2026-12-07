# Kayıt anketi ve keşif soruları sözleşmesi

Kaynak: `1-kayit-sorulari.pdf` ve `2-kesif-sorulari.pdf` (Aralık 2026). Frontend bu sözleşmeyi uyguluyor (`src/pages/auth/registrationQuestions.ts`, `src/pages/auth/registration.ts`, `src/api/types.ts`). ✅ Backend bu sözleşmeyi #12 ile uyguladı (`agent/P0-01-test-infra`); eski `matchSignature` kalktı.

## 1. Neden `matchSignature` kalkıyor

Eski imza 15 karakterlik bir string'di: 5 ilgi alanı kodu (50 seçenek, `A-Z a-x`) + 10 cevap (her biri tek hane). Yeni ankette:

- hobi sayısı 50'den 80'e çıktı (tek karakterlik kodlar yetmiyor),
- seçilen hobi sayısı sabit 5 değil, **3–7** arası,
- 12. soru serbest metin.

Bu yüzden imza yerine yapılandırılmış alanlar gönderiliyor.

## 2. `POST /auth/register` gövdesi

Kimlik alanları (`email`, `password`, `firstName`, `lastName`, `gender`, `department`) aynı kalıyor. `matchSignature` yerine:

| Alan            | Tip        | Kural                                                                                     |
| --------------- | ---------- | ----------------------------------------------------------------------------------------- |
| `interests`     | `string[]` | 3–7 eleman, tekrarsız, her biri aşağıdaki hobi anahtarlarından biri. Sıra önemsiz.        |
| `answers`       | `number[]` | Tam 10 eleman (soru 2–11 sırasıyla), her biri 1 tabanlı seçenek numarası, aralık aşağıda. |
| `giftAvoidance` | `string?`  | İsteğe bağlı, kırpılmış, en fazla 300 karakter. Boşsa alan hiç gönderilmez.               |

Örnek:

```json
{
  "email": "ayse@itu.edu.tr",
  "password": "…",
  "firstName": "Ayşe",
  "lastName": "Yılmaz",
  "gender": "FEMALE",
  "department": "BILGISAYAR_MUHENDISLIGI",
  "interests": ["film-sinema", "futbol", "kahve-kulturu"],
  "answers": [1, 3, 2, 4, 5, 6, 1, 2, 3, 4],
  "giftAvoidance": "Fıstık alerjim var."
}
```

Frontend `interests`'i katalog sırasına göre dizip gönderiyor; backend yine de sırayı önemsememeli.

Geçersiz gövde → `400 VALIDATION_ERROR`. Frontend aynı kuralları gönderimden önce kontrol ediyor (`registrationAnswersProblem`), yani bu hata normal akışta görülmemeli.

### Soru başına seçenek sayısı

`answers[i]` için geçerli aralık `1..OPTION_COUNTS[i]`:

```ts
const OPTION_COUNTS = [5, 5, 6, 4, 5, 6, 4, 5, 5, 5]; // soru 2..11
```

(Eski dizi `[4, 5, 6, 4, 5, 6, 6, 5, 6, 5]` idi; değişmeli. Aralık 2026: soru 8 6'dan 4'e indi. Backend hâlâ 6 kabul ederse kayıt kırılmaz, frontend zaten 1–4 gönderir; yine de backend dizisi güncellenmeli.)

| Soru | Metin                                                      | Seçenekler (1 tabanlı)                                                                              |
| ---- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 2    | Akşam arkadaşlarınla dışarı çıkıyorsun. Nereye gidersiniz? | 1. Kadıköy · 2. Üsküdar · 3. Taksim · 4. Beşiktaş · 5. Maçka/Nişantaşı                              |
| 3    | Bir sosyal medya seçsen?                                   | 1. Instagram · 2. Twitter · 3. TikTok · 4. Reddit · 5. Linkedin                                     |
| 4    | Olmazsa olmaz ulaşım aracın                                | 1. M2 · 2. M4 · 3. Vapur · 4. Metrobüs · 5. Marmaray · 6. Otobüs                                    |
| 5    | Okul çıkışı arkadaşlarınla dışardasın ne içersin?          | 1. Kahve · 2. Bira · 3. Soda · 4. Çay                                                               |
| 6    | Okuldasın ve açsın.                                        | 1. Med Makarna · 2. Küçük Ev Izgara Köfte · 3. Big Slice Pizza · 4. Bestra Salata · 5. Yemekhane    |
| 7    | Hangi manifest kızısın?                                    | 1. Zoktay · 2. Hilal · 3. Sueda · 4. Mina · 5. Esin · 6. Lidya                                      |
| 8    | Hangi hamam böceği viral videosusun?                       | 1. Deli gömlekli · 2. Polis çevirmesi · 3. Sosyetik · 4. Kebapçıda                                  |
| 9    | İstanbul'a misafirin geldi. Hangisine götürürsün           | 1. Fakülte Teras · 2. Moda Sahil · 3. İTÜ Ayazağa · 4. Noh Merdivenler · 5. Karaköy Faruk Güllüoğlu |
| 10   | Ayazağada iki saat boşluğun var. Nerede takılırsın?        | 1. MED · 2. Kovan · 3. Bestra · 4. Fanfan · 5. Gölet                                                |
| 11   | Med'deki Eslab kapanıyor. Yerine hangisi açılsın?          | 1. McDonald's · 2. Kahve Dünyası · 3. Bol Soslu Hatay Dürümcü · 4. Ocakbaşı · 5. Sushico            |

Soru 8'in 4 seçeneği görsel (hamam böceği resimleri, `src/assets/hamamBocegi/1.jpg` … `4.jpg`). Resim açılmazsa seçeneğin adı yazıyor. Backend için yalnızca numara önemli: geçerli cevaplar 1–4 (önceden 1–6).

Eski cevaplar için migration: değişiklikten önce kaydolanların soru 8 cevabı "Video 1–6" listesine göre. 1–4 artık başka resimleri gösteriyor, 5–6 hiçbir seçeneğe denk gelmiyor. Bu kayıtlar varsa eşleştirmeden önce soru 8 cevapları boşaltılmalı (ya da "aynı cevaplar" puanında ve istatistikte soru 8 sayılmamalı); yoksa eski bir "Video 2" yeni "Polis çevirmesi" gibi sayılır. Değişiklikten önce gerçek kayıt alınmadıysa bir şey yapmaya gerek yok.

Soru 1 hobi seçimi, soru 12 `giftAvoidance`.

### Hobi anahtarları (80)

Anahtarlar kalıcı kimliklerdir: etiket değişebilir, anahtar değişmez. Kategoriler yalnızca veri olarak duruyor (arayüzde gösterilmiyor); eşleşmede etiket/tag eşlemesi için kullanılabilir.

| #   | Category             | Key                     | Label                           |
| --- | -------------------- | ----------------------- | ------------------------------- |
| 1   | Kültür & Medya       | `film-sinema`           | Film & Sinema                   |
| 2   | Kültür & Medya       | `dizi-streaming`        | Dizi & Streaming                |
| 3   | Kültür & Medya       | `edebiyat-kitap`        | Edebiyat & Kitap                |
| 4   | Kültür & Medya       | `anime-manga`           | Anime & Manga                   |
| 5   | Kültür & Medya       | `fantastik-bilimkurgu`  | Fantastik / Bilimkurgu          |
| 6   | Kültür & Medya       | `polisiye-gerilim`      | Polisiye & Gerilim              |
| 7   | Kültür & Medya       | `cizgi-roman`           | Çizgi Roman                     |
| 8   | Kültür & Medya       | `standup-komedi`        | Stand-up & Komedi               |
| 9   | Kültür & Medya       | `tiyatro`               | Tiyatro                         |
| 10  | Kültür & Medya       | `muze-sergi`            | Müze & Sergi                    |
| 11  | Kültür & Medya       | `podcast`               | Podcast                         |
| 12  | Kültür & Medya       | `tarih`                 | Tarih                           |
| 13  | Kültür & Medya       | `psikoloji`             | Psikoloji                       |
| 14  | Kültür & Medya       | `felsefe`               | Felsefe                         |
| 15  | Kültür & Medya       | `dil-ogrenmek`          | Dil Öğrenmek                    |
| 16  | Kültür & Medya       | `yazi-yazmak`           | Yazı Yazmak / Blog / Günlük     |
| 17  | Kültür & Medya       | `siir`                  | Şiir                            |
| 18  | Müzik                | `konser-festival`       | Konser & Festival               |
| 19  | Müzik                | `enstruman-calmak`      | Enstrüman Çalmak                |
| 20  | Müzik                | `rock-metal`            | Rock / Metal                    |
| 21  | Müzik                | `rap-hiphop`            | Rap / Hip-Hop                   |
| 22  | Müzik                | `turkce-pop`            | Türkçe Pop                      |
| 23  | Müzik                | `alternatif-indie`      | Alternatif / Indie              |
| 24  | Müzik                | `elektronik-techno`     | Elektronik / Techno             |
| 25  | Müzik                | `anadolu-rock-thm`      | Anadolu Rock & Türk Halk Müziği |
| 26  | Müzik                | `klasik-caz`            | Klasik Müzik & Caz              |
| 27  | Müzik                | `kpop`                  | K-Pop                           |
| 28  | Müzik                | `muzik-produksiyonu-dj` | Müzik Prodüksiyonu / DJ         |
| 29  | Müzik                | `plak-kaset`            | Plak & Kaset                    |
| 30  | Spor                 | `fitness`               | Fitness                         |
| 31  | Spor                 | `futbol`                | Futbol                          |
| 32  | Spor                 | `basketbol`             | Basketbol                       |
| 33  | Spor                 | `voleybol`              | Voleybol                        |
| 34  | Spor                 | `kosu`                  | Koşu & Yarışlar                 |
| 35  | Spor                 | `yuzme`                 | Yüzme                           |
| 36  | Spor                 | `bisiklet`              | Bisiklet                        |
| 37  | Spor                 | `tenis-raket`           | Tenis / Raket Sporları          |
| 38  | Spor                 | `yoga-pilates`          | Yoga & Pilates                  |
| 39  | Spor                 | `dans`                  | Dans                            |
| 40  | Spor                 | `calisthenics`          | Calisthenics                    |
| 41  | Spor                 | `tirmanis`              | Tırmanış / Bouldering           |
| 42  | Spor                 | `dovus-sanatlari`       | Dövüş Sanatları / Boks          |
| 43  | Spor                 | `kis-sporlari`          | Kış Sporları                    |
| 44  | Spor                 | `yelken-kurek`          | Yelken & Kürek                  |
| 45  | Spor                 | `kaykay-paten`          | Kaykay / Paten                  |
| 46  | Spor                 | `eskrim`                | Eskrim                          |
| 47  | Spor                 | `formula1-motor`        | Formula 1 & Motor Sporları      |
| 48  | Oyun & Teknoloji     | `video-oyunlari`        | Video Oyunları                  |
| 49  | Oyun & Teknoloji     | `yazilim`               | Yazılım                         |
| 50  | Oyun & Teknoloji     | `espor`                 | E-Spor                          |
| 51  | Oyun & Teknoloji     | `oyun-gelistirme`       | Oyun Geliştirme                 |
| 52  | Oyun & Teknoloji     | `elektronik-donanim`    | Elektronik & Donanım            |
| 53  | Oyun & Teknoloji     | `robotik`               | Robotik                         |
| 54  | Sanat & El İşi       | `fotografcilik`         | Fotoğrafçılık                   |
| 55  | Sanat & El İşi       | `resim`                 | Resim Yapmak                    |
| 56  | Sanat & El İşi       | `dijital-cizim`         | Dijital Çizim / İllüstrasyon    |
| 57  | Sanat & El İşi       | `tasarim`               | Tasarım                         |
| 58  | Sanat & El İşi       | `video-montaj`          | Video Çekimi & Montaj           |
| 59  | Sanat & El İşi       | `moda-stil`             | Moda & Stil                     |
| 60  | Sanat & El İşi       | `lego-maket`            | Lego & Maket                    |
| 61  | Sanat & El İşi       | `orgu-el-sanatlari`     | Örgü & El Sanatları             |
| 62  | Doğa & Gezi          | `seyahat`               | Seyahat & Gezi                  |
| 63  | Doğa & Gezi          | `doga-yuruyusu`         | Doğa Yürüyüşü & Dağcılık        |
| 64  | Doğa & Gezi          | `kamp`                  | Kamp                            |
| 65  | Doğa & Gezi          | `kedi`                  | Kedi Bakmak                     |
| 66  | Doğa & Gezi          | `kopek`                 | Köpek Bakmak                    |
| 67  | Doğa & Gezi          | `bitki-bakimi`          | Bitki Bakımı                    |
| 68  | Doğa & Gezi          | `astronomi`             | Astronomi & Uzay                |
| 69  | Masa & Zekâ Oyunları | `masa-oyunlari`         | Masa Oyunları                   |
| 70  | Masa & Zekâ Oyunları | `satranc-strateji`      | Satranç & Strateji              |
| 71  | Masa & Zekâ Oyunları | `frp-dnd`               | FRP / D&D                       |
| 72  | Masa & Zekâ Oyunları | `kart-oyunlari`         | Kart Oyunları (TCG)             |
| 73  | Yeme-İçme            | `kahve-kulturu`         | Kahve Kültürü                   |
| 74  | Yeme-İçme            | `yemek-tatli`           | Yemek / Tatlı Yapmak            |
| 75  | Diğer                | `gonulluluk`            | Gönüllülük                      |
| 76  | Diğer                | `girisimcilik`          | Girişimcilik                    |
| 77  | Diğer                | `finans-yatirim`        | Finans & Yatırım                |
| 78  | Diğer                | `meditasyon`            | Meditasyon                      |
| 79  | Diğer                | `astroloji-tarot`       | Astroloji & Tarot               |
| 80  | Diğer                | `koleksiyonculuk`       | Koleksiyonculuk                 |

## 3. Saklama (Prisma)

`Participant.matchSignature String @db.VarChar(15)` yerine öneri:

```prisma
interests      String[]          // hobi anahtarları
answers        Int[]             // 10 eleman
giftAvoidance  String?  @db.VarChar(300)
```

Mevcut kayıtlar için migration: eski imzalar yeni hobi listesine birebir eşlenemez (50 → 80, sıralama farklı). Aralık 2026 kayıtları yeni sistemle açılacağı için eski satırların temizlenmesi ya da `interests = []` ile bırakılıp eşleşmeye alınmaması yeterli.

## 4. Okuma uçları

| Uç                                  | Değişiklik                                                                                                                               |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /me` → `participant`           | `matchSignature` yerine `interests`, `answers`, `giftAvoidance` (kendi verisi).                                                          |
| `GET /match` → `matchedParticipant` | `interests` ve `giftAvoidance` eklenmeli. `giftAvoidance` yalnızca hediye alacak kişiye (eşleşen tarafa) gösterilir; `answers` gerekmez. |
| `GET /match/signature`              | Uyum oranını yeni skora göre hesaplamalı (bkz. §5).                                                                                      |
| `GET /status/statistics`            | İlgi alanı istatistiği `interests` üzerinden sayılmalı (şu an imzanın ilk 5 karakterinden sayıyor).                                      |
| Admin katılımcı listesi / filtre    | `matchSignature` filtresi yerine `interests` (hasSome) filtresi.                                                                         |

Frontend `MatchProfile` sayfası `giftAvoidance` geldiğinde "Hediyesinde kaçınman gerekenler" bölümünü gösteriyor; gelmezse bölüm gizli.

## 5. Eşleşme

Eski algoritma sabit uzunluklu imzalar üzerinde karakter karşılaştırması yapıyor. Yeni veride:

- **Hobi benzerliği:** seçim sayısı 3–7 arası değiştiği için ortak sayı yerine Jaccard benzeri bir oran (`|A ∩ B| / |A ∪ B|`) kullanılmalı. Niş hobi ağırlığı (`NICHE_THRESHOLD`) korunabilir.
- **Ortak hobi yoksa yedek:** hobiler kategori/tag üzerinden karşılaştırılmalı (ör. `rock-metal` ile `konser-festival` aynı "müzik" tag'inde). PDF hobi → tag eşlemesini vermiyor; ilk sürümde §2'deki kategoriler tag olarak kullanılabilir, sonra elle zenginleştirilebilir.
- **Soru cevapları:** 10 cevabın birebir eşitliği, eskisi gibi.
- `giftAvoidance` eşleşmede kullanılmaz.

## 6. Keşif soruları

`DiscoveryQuestion` modeline iki alan:

```prisma
enum DiscoveryQuestionType { TEXT CHOICE }

type     DiscoveryQuestionType @default(TEXT)
options  String[]              // yalnızca CHOICE için, 2+ eleman
```

`GET /questions` her soruda `type` ve (CHOICE ise) `options` döner:

```json
{ "id": "…", "text": "Tatlı mı tuzlu mu?", "type": "CHOICE", "options": ["Tatlı", "Tuzlu"] }
```

Cevap gönderimi değişmiyor (`answerText`). CHOICE sorularda `answerText` seçeneğin **metni** olur; backend `options` içinde olmayan cevabı `400 VALIDATION_ERROR` ile reddetmeli. TEXT cevaplar kırpılır, 1–1000 karakter.

`type` alanı gelmeyen soruları frontend TEXT kabul ediyor, yani backend alanı sonradan ekleyebilir.

### Yeni soru listesi (32)

`prisma/discovery_questions_seed.ts` bu listeyle değiştirilmeli. 2025'e özgü sorular ve tekrarlar çıkarılmalı; cevabı olan eski sorular silinmez, `isActive = false` yapılır.

**Serbest metin (`TEXT`)**

1. İTÜ'deki favori yerin neresi?
2. Ne tarz müzik dinlersin?
3. En sevdiğin müzik grubu/sanatçı nedir?
4. En sevdiğin spor dalı?
5. İTÜ'den en sevdiğin hobi kulübü?
6. Hayatta en tutkulu olduğun şey?
7. En sevdiğin yazar?
8. Tekrar tekrar izleyebileceğin film veya dizi?
9. Asla almak istemeyeceğin hediye çeşitleri?
10. Bir ayda en çok para harcadığın şey?
11. Sıkıldığında ne yaparsın?
12. Yeni bir hobi edinecek olsan neyi seçerdin?
13. Final haftası bitince ilk yapacağın şey?
14. 2026'da kampüste yaşadığın en unutulmaz an?
15. 2027 için kendine koyduğun en gerçekçi hedef?
16. 2026'da İTÜ'de yaşadığın en kaotik an?
17. 2026'da seni en çok değiştiren olay?
18. 2026'da İTÜ'de en çok yaptığın aktivite?
19. Küçük ama seni mutlu eden bir şey?
20. Son zamanlarda almayı düşünüp ertelediğin bir şey?
21. En sevdiğin atıştırmalık veya tatlı?
22. Hangi kokuları seversin?
23. Bayıldığın bir evren/karakter var mı? (Harry Potter, Marvel, Ghibli…)
24. Biriktirdiğin ya da koleksiyonunu yaptığın bir şey?
25. Telefonunda en çok vakit geçirdiğin uygulama?
26. Kışın vazgeçilmezin? (kalın çorap, termos, battaniye…)
27. En sık giydiğin renk hangisi?

**İki seçenekli (`CHOICE`)**

28. Evde mi dışarıda mı vakit geçirmeyi tercih edersin? — Evde / Dışarıda
29. Sabah insanı mısın, gece insanı mı? — Sabah / Gece
30. Dram mı komedi mi? — Dram / Komedi
31. Günlük giyimde rahat mı şık mı? — Rahat / Şık
32. Tatlı mı tuzlu mu? — Tatlı / Tuzlu
