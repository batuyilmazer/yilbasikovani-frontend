// Registration questionnaire. The answers are encoded into matchSignature
// (see registration.ts), so the order of options and the option codes must stay
// in sync with the backend's matching algorithm.

import type { QuestionOption } from './steps/QuestionStep';

/** Hobbies: the user picks exactly this many. */
export const MULTI_SELECT_COUNT = 5;

// 50 options with label -> value mapping
export const MULTI_SELECT_OPTIONS: { label: string; value: string }[] = [
  { label: 'Edebiyat & Kitap', value: 'A' },
  { label: 'Fantastik/Sci-Fi', value: 'B' },
  { label: 'Sanat & Tasarım', value: 'C' },
  { label: 'Film & Dizi & Sinema', value: 'D' },
  { label: 'Dizi & Streaming', value: 'E' },
  { label: 'Video Oyunları', value: 'F' },
  { label: 'Rock/Metal Müzik', value: 'G' },
  { label: 'Yazılım & Kodlama', value: 'H' },
  { label: 'Dağcılık', value: 'I' },
  { label: 'Kahve Kültürü', value: 'J' },
  { label: 'Mutfak & Yemek Yapmak', value: 'K' },
  { label: 'Alternatif Müzik', value: 'L' },
  { label: 'Klasik Müzik & Caz', value: 'M' },
  { label: 'Spor & Fitness', value: 'N' },
  { label: 'Doğa Yürüyüşü', value: 'O' },
  { label: 'Fotoğrafçılık', value: 'P' },
  { label: 'Finans & Yatırım', value: 'Q' },
  { label: 'Gönüllülük Faaliyetleri', value: 'R' },
  { label: 'Yoga & Meditasyon', value: 'S' },
  { label: 'Bisiklete Binmek', value: 'T' },
  { label: 'Satranç & Strateji Oyunları', value: 'U' },
  { label: 'Kış Sporları', value: 'V' },
  { label: 'Tiyatro', value: 'W' },
  { label: 'Masa Oyunları', value: 'X' },
  { label: 'Eskrim', value: 'Y' },
  { label: 'Tarih & Politika', value: 'Z' },
  { label: 'Enstrüman Çalmak', value: 'a' },
  { label: 'Astroloji', value: 'b' },
  { label: 'Örgü / El Sanatları', value: 'c' },
  { label: 'Kampçılık', value: 'd' },
  { label: 'Bahçe İşleri & Bitki Bakımı', value: 'e' },
  { label: 'Formula 1', value: 'f' },
  { label: 'Dans', value: 'g' },
  { label: 'Astronomi ve Uzay', value: 'h' },
  { label: 'Koleksiyonculuk', value: 'i' },
  { label: 'Resim Yapmak', value: 'j' },
  { label: 'Dijital Çizim / İllüstrasyon', value: 'k' },
  { label: 'Futbol', value: 'l' },
  { label: 'Borsa & Kripto', value: 'm' },
  { label: 'Dövüş sanatları', value: 'n' },
  { label: 'E-Spor', value: 'o' },
  { label: 'Evcil Hayvanlar', value: 'p' },
  { label: 'Koşulara katılmak', value: 'q' },
  { label: 'Gurme Gezileri', value: 'r' },
  { label: 'Moda Tasarımı', value: 's' },
  { label: 'Basketbol', value: 't' },
  { label: 'Çizgi Roman', value: 'u' },
  { label: 'Yazı yazmak', value: 'v' },
  { label: 'Tenis / Raket Sporları', value: 'w' },
  { label: 'Komedi', value: 'x' },
];

// 10 single-choice questions (questions 2-11)
// Options can be:
// - A string: ['Option 1', 'Option 2'] (text only)
// - An object: [{ text: 'Option 1', image: '/images/option1.jpg' }] (text + image)
// - An object: [{ image: '/images/option1.jpg' }] (image only, no text)
export const QUESTIONS: { id: number; text: string; options: QuestionOption[] }[] = [
  {
    id: 2,
    text: 'Akşam arkadaşlarınla dışarı çıkıyorsun. Nereye gidersiniz?',
    options: ['Kadıköy', 'Üsküdar', 'Taksim/Cihangir', 'Maçka/Nişantaşı'],
  },
  {
    id: 3,
    text: 'Bir sosyal medya seçsen?',
    options: ['Instagram', 'Twitter', 'TikTok', 'Reddit', 'Linkedin'],
  },
  {
    id: 4,
    text: 'Olmazsa olmaz ulaşım aracın',
    options: ['M2', 'M4', 'Vapur', 'Metrobüs', 'Marmaray', 'Otobüs'],
  },
  {
    id: 5,
    text: 'Okul çıkışı arkadaşlarınla dışardasın ne içersin?',
    options: ['Kahve', 'Bira', 'Soda', 'Çay'],
  },
  {
    id: 6,
    text: 'Okuldasın ve açsın.',
    options: ['Med Makarna', 'Küçük Ev Izgara Köfte', 'Big Slice Pizza', 'Med Börek', 'Yemekhane'],
  },
  {
    id: 7,
    text: 'Hangi manifest kızısın?',
    options: ['Zoktay', 'Hilal', 'Sueda', 'Mina', 'Esin', 'Lidya'],
  },
  {
    id: 8,
    text: 'Favori fatih terimin?',
    options: [
      { image: '/images/fatihTerim/1.webp' },
      { image: '/images/fatihTerim/2.webp' },
      { image: '/images/fatihTerim/3.webp' },
      { image: '/images/fatihTerim/4.webp' },
      { image: '/images/fatihTerim/5.webp' },
      { image: '/images/fatihTerim/6.webp' },
    ],
  },
  {
    id: 9,
    text: "İstanbul'a misafirin geldi. Hangisine götürürsün",
    options: ['Fakülte Teras', 'Moda Sahil', 'İTÜ Ayazağa', 'Noh Merdivenler', 'Karaköy Faruk Güllüoğlu'],
  },
  {
    id: 10,
    text: 'Ayazağada iki saat boşluğun var. Nerede takılırsın?',
    options: ['MED', 'Kovan', 'SAL', 'Fanfan', 'Big Slice', 'Küçük Ev'],
  },
  {
    id: 11,
    text: "Med'deki Eslab kapanıyor. Yerine hangisi açılsın?",
    options: ["McDonald's", 'Harman', 'Bol Soslu Hatay Dürümcü', 'Ocakbaşı', 'Sushico'],
  },
];
