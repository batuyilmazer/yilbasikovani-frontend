// Per-event content. Update this file for each new edition of the event.
// Bump a storage key's version suffix to show the announcement again to returning visitors.

/** Image announcement shown once per browser session on the landing and home pages. */
export const EVENT_ANNOUNCEMENT = {
  storageKey: 'announcement_shown_v1',
  image: { src: '/images/etkinlik4x5.webp', width: 2000, height: 2500, alt: 'Etkinlik duyurusu' },
  linkUrl: 'https://x.com/ituacmsc/status/2002393614010159218',
};

/** Safety notice shown once per session when the chat page opens. */
export const CHAT_NOTICE = {
  storageKey: 'chat_announcement_shown_v1',
  title: 'Önemli Uyarı',
  paragraphs: [
    'Chat fonksiyonu buluşmanızı kolay bir şekilde ayarlamanız için eklenmiştir.',
    'Özel ve hassas bilgilerinizi buradan paylaşmayın.',
    'Buluşmanızı kampüsün kalabalık noktalarında gerçekleştirmenizi şiddetle tavsiye ederiz.',
    "Eğer match'iniz inaktifse, nerede buluşacağınıza karar veremiyorsanız ya da eğlenceli bir hediyeleşme deneyimi yaşamak istiyorsanız 26 Aralık 17:00'da İTÜ Ayazağa MekanSAL'da düzenleyeceğimiz etkinliğimize davetlisiniz.",
    "Match'iniz inaktifse ve hediyenizi hazırlamış olsanız bile bu etkinlikte rastgele bir hediyeleşme deneyimi yaşayabileceksiniz.",
  ],
};
