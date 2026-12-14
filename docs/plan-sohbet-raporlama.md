# Plan: sohbette mesaj raporlama

> Durum: **Yapıldı** (2026-12-14, #41) · Plan tarihi: 2026-12-07 · Ön koşul: backend [#33](https://github.com/arcaerdogar/itu-secretsanta-backend/issues/33) (master'da)
>
> Verilen kararlar: Basılı tutma ve sağ tık, "Bildir / Kopyala" menüsünü açar (§4). Menü balonun içinde görünür. Seçili metne sağ tıklanınca tarayıcının kendi menüsü kalır. Gerçek telefonlardaki elle kontrol (§6) henüz yapılmadı.

Uygulamada kullanıcının sohbeti raporlayabileceği bir ekran yok. `POST /match/report` frontend'de hiç çağrılmıyor. Bu plan, eşleştiği kişinin mesajlarını bildirmek isteyen kullanıcı için bir seçim modu tarif ediyor. Kural şu: gözlemci yalnızca bildirilen mesajları görecek ([gozlemci-erisimi.md](./backend/gozlemci-erisimi.md) §4). Bu yüzden kullanıcının hangi mesajları bildirdiğini tek tek seçmesi gerekiyor.

## 1. Ön koşul: backend

#33 gelmeden ekran yapılmayacak. #33 ile gelecekler:

- `POST /match/report` → `{ scope: "CHAT", messageIds: string[], description? }`
  - 1–20 mesaj, yalnızca karşı tarafın mesajları.
  - Kurala uymayan isteğe `400 INVALID_REPORTED_MESSAGES`.
- Backend seçilen mesajların kopyasını rapora yazar. Admin tarafında bu kopya `reportedMessages` olarak döner.

Başlamadan önce kontrol edilecekler: alan adları, sınırlar ve hata kodları issue'daki gibi mi kaldı? `POST /match/report` başka hangi hata kodlarını dönüyor? (ör. aynı mesajı ikinci kez bildirme, rate limit)

## 2. Kullanıcı akışı

1. **Seçim modunu açma:** Karşı tarafın bir mesajına basılı tutunca seçim modu açılır ve o mesaj seçili gelir.
2. **Mesaj ekleme:** Seçim modundayken diğer mesajlara dokunmak onları seçer ya da seçimden çıkarır. Kendi mesajlar seçilemez, soluk görünür. En fazla 20 mesaj seçilebilir; 21.'de "En fazla 20 mesaj bildirebilirsin" uyarısı çıkar.
3. **Seçim çubuğu:** Mesaj yazma alanının yerine bir çubuk gelir: "Vazgeç" ve "Bildir (n)".
4. **Gönderme:** "Bildir (n)" bir pencere açar. Pencerede seçilen mesajların kısa önizlemesi ve isteğe bağlı açıklama alanı var; açıklama en fazla 1000 karakter (içerik raporlarıyla aynı). Bir de "Gönder" butonu.
5. **Sonuç:** Başarılı olursa seçim modu kapanır ve "Bildirimin alındı. Ekibimiz inceleyecek." mesajı görünür. Hata olursa pencere açık kalır, hata Türkçe metinle gösterilir.

**Basılı tutmayı bilmeyenler için ikinci giriş:** Sohbet başlığına (`chat-header`) bir "Mesaj bildir" butonu ya da menü öğesi konur. Bu, seçim modunu hiçbir mesaj seçili olmadan açar. Ekran okuyucu ve klavye kullananlar da özelliğe buradan ulaşır. Seçim modunda her mesaj bir onay kutusu gibi davranır (`role="checkbox"`, `aria-checked`).

**Masaüstü:** Mesaja sağ tıklamak, basılı tutmakla aynı işi yapar.

## 3. Basılı tutma hareketi

Native API gerekmiyor; Pointer Events yeterli. iOS Safari, Android Chrome ve ana ekrana eklenmiş PWA'da aynı şekilde çalışır.

- **Başlangıç:** `pointerdown` ile ~500 ms'lik bir zamanlayıcı başlar.
- **İptal:** Zamanlayıcı şu durumlarda iptal olur:
  - Parmak 10 pikselden fazla kayarsa (kullanıcı sohbeti kaydırıyordur).
  - `pointerup`, `pointercancel` ya da liste kaydırılırsa.
- **Tetiklenince:** Ardından gelen `click` yutulur; yoksa aynı dokunuş mesajı seçimden geri çıkarır.
- **Sağ tık:** `contextmenu` olayında `preventDefault` çağrılıp aynı akış açılır. Android uzun basmada bu olayı da üretir; iki yol tek bir yere bağlanmalı ki menü iki kez açılmasın.
- **Titreşim:** `navigator.vibrate?.(10)` ile hafif bir titreşim. Yalnızca Android'de çalışır, iOS'ta yok sayılır.
- **Kod:** Mantık ayrı bir hook'ta durur (ör. `src/pages/chat/useLongPress.ts`) ve `ChatMessageList`'teki balonlara bağlanır.

## 4. Native davranışla çakışma

Bugün mesaja basılı tutunca telefon metni seçiyor: iOS'ta "Kopyala / Araştır" menüsü, Android'de seçim çubuğu çıkıyor. Bizim hareketimizle birlikte iki menü üst üste açılır. Çözüm:

- **Metin seçimini kapatma:** Karşı tarafın mesaj balonlarında şu kurallar konur: `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none`.
- **Kopyalama:** Kopyalama kaybolmasın diye kendi küçük menümüz olur. Basılı tutma doğrudan seçim moduna girmek yerine iki seçenekli bir menü açabilir: "Bildir" ve "Kopyala". Kopyalama `navigator.clipboard.writeText` ile yapılır; kullanıcı hareketiyle çağrıldığı için PWA'da çalışır. Bu ara menünün gerekip gerekmediği kodlarken kararlaştırılacak. Gerekmezse kopyalama ayrı bir yoldan sunulur.
- **Kendi mesajlar:** Kendi mesajlarda native seçim açık kalabilir, çünkü onlar bildirilemiyor.
- **Kaydırma:** Liste kaydırması bozulmaz; `touch-action` değiştirilmez.
- **Linkler:** Mesajlarda link gösterilmiyor, link önizlemesiyle çakışma yok. İleride linkler eklenirse bu bölüm yeniden düşünülmeli.

## 5. Dosyalar

| Dosya                                   | İş                                                                                  |
| --------------------------------------- | ----------------------------------------------------------------------------------- |
| `src/reports/matchReports.ts` (yeni)    | `sendChatReport({ messageIds, description })`, hata kodu → Türkçe metin             |
| `src/pages/chat/useLongPress.ts` (yeni) | Basılı tutma / sağ tık hook'u                                                       |
| `src/pages/chat/ChatMessageList.tsx`    | Seçim modu, seçili ve seçilemez balon durumları, erişilebilirlik özellikleri        |
| `src/pages/Chat.tsx`                    | Seçim durumu, başlıktaki "Mesaj bildir" girişi, yazma alanı yerine seçim çubuğu     |
| `src/pages/Chat.css`                    | Seçim stilleri, balonlarda `user-select` / `touch-callout`                          |
| Rapor penceresi                         | Mevcut içerik raporu penceresi yeniden kullanılabiliyorsa o; yoksa yeni bir bileşen |
| `src/mocks/handlers.ts`                 | `/match/report` için `messageIds` doğrulaması ve hata kodları                       |

## 6. Testler

- **Basılı tutma hook'u:** süre dolunca tetiklenir; kaydırma, erken bırakma ve `pointercancel` iptal eder; sağ tık aynı akışı açar.
- **Seçim modu:**
  - Kendi mesaj seçilemez, 20 sınırı uygulanır.
  - "Vazgeç" seçimi temizler.
  - Başlıktaki giriş, mod açılınca hiçbir mesajı seçili getirmez.
- **Gönderme:** doğru body gider; başarıda mod kapanır; hata metinleri Türkçe gösterilir.
- **Elle kontrol:**
  - Gerçek bir iPhone'da (Safari ve ana ekran PWA) ve bir Android telefonda (Chrome ve PWA): native menü çıkmıyor mu, kaydırma bozulmuyor mu?
  - Masaüstünde sağ tık çalışıyor mu?

## 7. İlgili işler (ayrı)

Bu planın parçası değiller ama aynı backend işlerine bağlılar:

- **Admin paneli, eşleşme raporları:** `reportedMessages` gösterilecek. Kopyası olmayan eski raporlarda "Bu rapor bildirilen mesajlar olmadan açılmış" notu çıkacak. (#33)
- **Gözlemci rapor formları:** Durum ve not formu gözlemciye açılacak; "Takma adı sıfırla" ve "Askıya al" butonları eklenecek. (#32)
