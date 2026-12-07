# Hamam böceği sorusu (8. soru)

Dört seçeneğin görselleri buraya, seçenek numarasıyla adlandırılarak konur: şu an `1.jpg` … `4.jpg`. Seçenek adları `src/pages/auth/registrationQuestions.ts` içinde (8. soru).

- Görsel: png, jpg/jpeg, gif (hareketli olabilir), webp, avif, apng.
- Video: mp4, webm, mov. Sessiz, döngülü ve sayfa içinde oynar. "Hareketi azalt" açıksa ilk karede durur.
- Her tarayıcıda oynaması için video **H.264 kodekli mp4** olmalı. `.mov` Safari'de her zaman, diğer tarayıcılarda yalnızca H.264 ise oynar.
- Dosya kutuya sığacak şekilde ortalanır (kare ya da kareye yakın oran en iyi görünür). Videoları kısa (birkaç saniye) ve küçük (≲1–2 MB) tut: kayıt sırasında mobil veriyle iniyor.

Dosyası olmayan seçenek adıyla (yazı olarak) görünür; dosya bozuksa ya da tarayıcı açamazsa da aynı yazıya döner. Kod değişikliği gerekmez: `npm run build` dosyaları kendisi bulur (`src/pages/auth/optionMedia.ts`).
