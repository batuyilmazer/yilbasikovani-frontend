// Per-event content. Update this file for each new edition of the event.
// Bump a storage key's version suffix to show a notice again to returning visitors.

/** Safety notice shown once per session when the chat page opens. */
export const CHAT_NOTICE = {
  storageKey: 'chat_announcement_shown_v1',
  title: 'Önemli Uyarı',
  paragraphs: [
    'Chat fonksiyonu buluşmanızı kolay bir şekilde ayarlamanız için eklenmiştir.',
    'Özel ve hassas bilgilerinizi buradan paylaşmayın.',
    'Buluşmanızı kampüsün kalabalık noktalarında gerçekleştirmenizi şiddetle tavsiye ederiz.',
  ],
};
