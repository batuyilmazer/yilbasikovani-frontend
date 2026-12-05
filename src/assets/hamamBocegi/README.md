# Hamam böceği sorusu (8. soru)

Altı viral videonun görselleri buraya, seçenek numarasıyla adlandırılarak konur: `1.gif`, `2.mp4`, `3.png` … `6.webm`.

- Görsel: png, jpg/jpeg, gif (hareketli olabilir), webp, avif, apng.
- Video: mp4, webm, mov. Sessiz, döngülü ve sayfa içinde oynar. "Hareketi azalt" açıksa ilk karede durur.
- Her tarayıcıda oynaması için video **H.264 kodekli mp4** olmalı. `.mov` Safari'de her zaman, diğer tarayıcılarda yalnızca H.264 ise oynar.
- Dosya kutuya sığacak şekilde ortalanır (kare ya da kareye yakın oran en iyi görünür). Videoları kısa (birkaç saniye) ve küçük (≲1–2 MB) tut: kayıt sırasında mobil veriyle iniyor.

Dosyası olmayan seçenek "Video N" yazısıyla görünür; dosya bozuksa ya da tarayıcı açamazsa da aynı yazıya döner. Kod değişikliği gerekmez: `npm run build` dosyaları kendisi bulur (`src/pages/auth/optionMedia.ts`).
