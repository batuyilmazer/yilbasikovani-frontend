/** Limits and Turkish texts of the chat page. */

export const MAX_MESSAGE_LENGTH = 5000;
/** Messages per history request (the backend allows at most 100). */
export const HISTORY_PAGE_SIZE = 100;

export const CHAT_CLOSED_MESSAGE = 'Chat şu anda kapalı. Chat sadece hediyeleşme döneminde açık.';
export const CONNECTION_FAILED_MESSAGE = 'Chat bağlantısı kurulamadı. Sayfayı yenileyip tekrar dene.';

/** Chat wording for backend codes (REST, handshake refusals and socket `error` events). */
export const CHAT_ERROR_MESSAGES: Record<string, string> = {
  PHASE_NOT_OPEN: CHAT_CLOSED_MESSAGE,
  MATCH_NOT_FOUND: 'Sana ait bir eşleşme bulunamadı, bu yüzden chat odan yok.',
  PARTICIPANT_NOT_FOUND: 'Katılımcı kaydın bulunamadı, bu yüzden chat odana bağlanılamadı.',
  INVALID_MESSAGE_DATA: `Mesajın gönderilemedi: mesaj boş olamaz ve en fazla ${MAX_MESSAGE_LENGTH} karakter olabilir.`,
  DB_SAVE_ERROR: 'Mesajın kaydedilemedi. Lütfen tekrar gönder.',
  RATE_LIMITED: 'Çok hızlı mesaj gönderiyorsun. Birkaç saniye bekleyip tekrar dene.',
  INVALID_SOCKET_STATE: 'Bağlantıda bir sorun oluştu. Sayfayı yenileyip tekrar dene.',
  // Token refusals that remain after one refresh-and-reconnect attempt.
  UNAUTHORIZED: CONNECTION_FAILED_MESSAGE,
  NO_ACCESS_TOKEN: CONNECTION_FAILED_MESSAGE,
  INTERNAL_SERVER_ERROR: 'Chat sunucusunda bir sorun oluştu. Lütfen biraz sonra tekrar dene.',
  UNKNOWN_ERROR: CONNECTION_FAILED_MESSAGE,
};

/** Errors about one message: the connection stays open and the text goes back to the input. */
export const MESSAGE_ERROR_CODES = new Set(['INVALID_MESSAGE_DATA', 'DB_SAVE_ERROR', 'RATE_LIMITED']);
