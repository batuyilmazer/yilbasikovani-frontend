// Registration questionnaire (docs: 1-kayit-sorulari.pdf). The answers are sent as
// `interests`, `answers` and `giftAvoidance` (see registration.ts); hobby keys and the
// order of options must stay in sync with the backend's matching algorithm.

import type { QuestionOption } from './steps/QuestionStep';
import { mediaOptions } from './optionMedia';

/** Hobbies: the user picks at least MIN and at most MAX. */
export const HOBBY_MIN = 3;
export const HOBBY_MAX = 7;

export interface Hobby {
  /** Stable key sent to the backend. Never rename one: matching and statistics use it. */
  key: string;
  label: string;
}

export interface HobbyCategory {
  key: string;
  label: string;
  hobbies: Hobby[];
}

/** 80 hobbies in 9 categories, shown as category tabs in this order. */
export const HOBBY_CATEGORIES: HobbyCategory[] = [
  {
    key: 'kultur-medya',
    label: 'Kültür & Medya',
    hobbies: [
      { key: 'film-sinema', label: 'Film & Sinema' },
      { key: 'dizi-streaming', label: 'Dizi & Streaming' },
      { key: 'edebiyat-kitap', label: 'Edebiyat & Kitap' },
      { key: 'anime-manga', label: 'Anime & Manga' },
      { key: 'fantastik-bilimkurgu', label: 'Fantastik / Bilimkurgu' },
      { key: 'polisiye-gerilim', label: 'Polisiye & Gerilim' },
      { key: 'cizgi-roman', label: 'Çizgi Roman' },
      { key: 'standup-komedi', label: 'Stand-up & Komedi' },
      { key: 'tiyatro', label: 'Tiyatro' },
      { key: 'muze-sergi', label: 'Müze & Sergi' },
      { key: 'podcast', label: 'Podcast' },
      { key: 'tarih', label: 'Tarih' },
      { key: 'psikoloji', label: 'Psikoloji' },
      { key: 'felsefe', label: 'Felsefe' },
      { key: 'dil-ogrenmek', label: 'Dil Öğrenmek' },
      { key: 'yazi-yazmak', label: 'Yazı Yazmak / Blog / Günlük' },
      { key: 'siir', label: 'Şiir' },
    ],
  },
  {
    key: 'muzik',
    label: 'Müzik',
    hobbies: [
      { key: 'konser-festival', label: 'Konser & Festival' },
      { key: 'enstruman-calmak', label: 'Enstrüman Çalmak' },
      { key: 'rock-metal', label: 'Rock / Metal' },
      { key: 'rap-hiphop', label: 'Rap / Hip-Hop' },
      { key: 'turkce-pop', label: 'Türkçe Pop' },
      { key: 'alternatif-indie', label: 'Alternatif / Indie' },
      { key: 'elektronik-techno', label: 'Elektronik / Techno' },
      { key: 'anadolu-rock-thm', label: 'Anadolu Rock & Türk Halk Müziği' },
      { key: 'klasik-caz', label: 'Klasik Müzik & Caz' },
      { key: 'kpop', label: 'K-Pop' },
      { key: 'muzik-produksiyonu-dj', label: 'Müzik Prodüksiyonu / DJ' },
      { key: 'plak-kaset', label: 'Plak & Kaset' },
    ],
  },
  {
    key: 'spor',
    label: 'Spor',
    hobbies: [
      { key: 'fitness', label: 'Fitness' },
      { key: 'futbol', label: 'Futbol' },
      { key: 'basketbol', label: 'Basketbol' },
      { key: 'voleybol', label: 'Voleybol' },
      { key: 'kosu', label: 'Koşu & Yarışlar' },
      { key: 'yuzme', label: 'Yüzme' },
      { key: 'bisiklet', label: 'Bisiklet' },
      { key: 'tenis-raket', label: 'Tenis / Raket Sporları' },
      { key: 'yoga-pilates', label: 'Yoga & Pilates' },
      { key: 'dans', label: 'Dans' },
      { key: 'calisthenics', label: 'Calisthenics' },
      { key: 'tirmanis', label: 'Tırmanış / Bouldering' },
      { key: 'dovus-sanatlari', label: 'Dövüş Sanatları / Boks' },
      { key: 'kis-sporlari', label: 'Kış Sporları' },
      { key: 'yelken-kurek', label: 'Yelken & Kürek' },
      { key: 'kaykay-paten', label: 'Kaykay / Paten' },
      { key: 'eskrim', label: 'Eskrim' },
      { key: 'formula1-motor', label: 'Formula 1 & Motor Sporları' },
    ],
  },
  {
    key: 'oyun-teknoloji',
    label: 'Oyun & Teknoloji',
    hobbies: [
      { key: 'video-oyunlari', label: 'Video Oyunları' },
      { key: 'yazilim', label: 'Yazılım' },
      { key: 'espor', label: 'E-Spor' },
      { key: 'oyun-gelistirme', label: 'Oyun Geliştirme' },
      { key: 'elektronik-donanim', label: 'Elektronik & Donanım' },
      { key: 'robotik', label: 'Robotik' },
    ],
  },
  {
    key: 'sanat-el-isi',
    label: 'Sanat & El İşi',
    hobbies: [
      { key: 'fotografcilik', label: 'Fotoğrafçılık' },
      { key: 'resim', label: 'Resim Yapmak' },
      { key: 'dijital-cizim', label: 'Dijital Çizim / İllüstrasyon' },
      { key: 'tasarim', label: 'Tasarım' },
      { key: 'video-montaj', label: 'Video Çekimi & Montaj' },
      { key: 'moda-stil', label: 'Moda & Stil' },
      { key: 'lego-maket', label: 'Lego & Maket' },
      { key: 'orgu-el-sanatlari', label: 'Örgü & El Sanatları' },
    ],
  },
  {
    key: 'doga-gezi',
    label: 'Doğa & Gezi',
    hobbies: [
      { key: 'seyahat', label: 'Seyahat & Gezi' },
      { key: 'doga-yuruyusu', label: 'Doğa Yürüyüşü & Dağcılık' },
      { key: 'kamp', label: 'Kamp' },
      { key: 'kedi', label: 'Kedi Bakmak' },
      { key: 'kopek', label: 'Köpek Bakmak' },
      { key: 'bitki-bakimi', label: 'Bitki Bakımı' },
      { key: 'astronomi', label: 'Astronomi & Uzay' },
    ],
  },
  {
    key: 'masa-zeka',
    label: 'Masa & Zekâ Oyunları',
    hobbies: [
      { key: 'masa-oyunlari', label: 'Masa Oyunları' },
      { key: 'satranc-strateji', label: 'Satranç & Strateji' },
      { key: 'frp-dnd', label: 'FRP / D&D' },
      { key: 'kart-oyunlari', label: 'Kart Oyunları (TCG)' },
    ],
  },
  {
    key: 'yeme-icme',
    label: 'Yeme-İçme',
    hobbies: [
      { key: 'kahve-kulturu', label: 'Kahve Kültürü' },
      { key: 'yemek-tatli', label: 'Yemek / Tatlı Yapmak' },
    ],
  },
  {
    key: 'diger',
    label: 'Diğer',
    hobbies: [
      { key: 'gonulluluk', label: 'Gönüllülük' },
      { key: 'girisimcilik', label: 'Girişimcilik' },
      { key: 'finans-yatirim', label: 'Finans & Yatırım' },
      { key: 'meditasyon', label: 'Meditasyon' },
      { key: 'astroloji-tarot', label: 'Astroloji & Tarot' },
      { key: 'koleksiyonculuk', label: 'Koleksiyonculuk' },
    ],
  },
];

/** All hobbies in display order. */
export const HOBBIES: Hobby[] = HOBBY_CATEGORIES.flatMap((category) => category.hobbies);

const HOBBY_LABELS = new Map(HOBBIES.map((hobby) => [hobby.key, hobby.label]));

/** Label of a hobby key, or the key itself for one this version does not know. */
export const hobbyLabel = (key: string): string => HOBBY_LABELS.get(key) ?? key;

// 10 single-choice questions (questions 2-11). The answer is the 1-based option number.
// Options can be:
// - A string: ['Option 1', 'Option 2'] (text only)
// - An object: [{ text: 'Option 1', image: '/images/option1.jpg' }] (text + image)
// - An object: [{ image: '/images/option1.jpg' }] (image only, no text)
// - An object: [{ media: url, label: 'Option 1' }] (png, gif or video; see optionMedia.ts)
export const QUESTIONS: { id: number; text: string; options: QuestionOption[] }[] = [
  {
    id: 2,
    text: 'Akşam arkadaşlarınla dışarı çıkıyorsun. Nereye gidersiniz?',
    options: ['Kadıköy', 'Üsküdar', 'Taksim', 'Beşiktaş', 'Maçka/Nişantaşı'],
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
    options: ['Med Makarna', 'Küçük Ev Izgara Köfte', 'Big Slice Pizza', 'Bestra Salata', 'Yemekhane'],
  },
  {
    id: 7,
    text: 'Hangi manifest kızısın?',
    options: ['Zoktay', 'Hilal', 'Sueda', 'Mina', 'Esin', 'Lidya'],
  },
  {
    id: 8,
    text: 'Hangi hamam böceği viral videosusun?',
    // One picture per option in src/assets/hamamBocegi/ (1.jpg … 4.jpg; see its README).
    // The label is the tile's accessible name, and its text if the picture fails to load.
    options: mediaOptions(['Deli gömlekli', 'Polis çevirmesi', 'Sosyetik', 'Kebapçıda']),
  },
  {
    id: 9,
    text: "İstanbul'a misafirin geldi. Hangisine götürürsün",
    options: ['Fakülte Teras', 'Moda Sahil', 'İTÜ Ayazağa', 'Noh Merdivenler', 'Karaköy Faruk Güllüoğlu'],
  },
  {
    id: 10,
    text: 'Ayazağada iki saat boşluğun var. Nerede takılırsın?',
    options: ['MED', 'Kovan', 'Bestra', 'Fanfan', 'Gölet'],
  },
  {
    id: 11,
    text: "Med'deki Eslab kapanıyor. Yerine hangisi açılsın?",
    options: ["McDonald's", 'Kahve Dünyası', 'Bol Soslu Hatay Dürümcü', 'Ocakbaşı', 'Sushico'],
  },
];

/** Question 12: optional free text, shown only to the person buying the gift (not used for matching). */
export const GIFT_AVOIDANCE_QUESTION = {
  id: 12,
  text: 'Hediyende kaçınılması gereken bir şey var mı?',
  hint: 'Örn. alerji, yemediğin yiyecekler, kokulu ürün istememek. Eşleşmede kullanılmaz; sadece sana hediye alacak kişiye gösterilir.',
  maxLength: 300,
};
