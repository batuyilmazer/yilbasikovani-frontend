import { ACK_TIMEOUT_CODE, NOT_CONNECTED_CODE } from '../../api/socket';

/** Limits and Turkish texts of the chat page. */

export const MAX_MESSAGE_LENGTH = 5000;
/** Messages per history request (the backend allows at most 100). */
export const HISTORY_PAGE_SIZE = 100;

export const CHAT_CLOSED_MESSAGE = 'Chat şu anda kapalı. Chat sadece hediyeleşme döneminde açık.';
/** The server's code on every way it tells that the partner changed. */
export const MATCH_CHANGED_CODE = 'MATCH_CHANGED';
export const MATCH_CHANGED_CONNECTING = 'Eşin değişti. Yeni eşinle sohbet açılıyor.';
export const MATCH_CHANGED_CONNECTED = 'Eşin değişti. Artık yeni eşinle yazışıyorsun.';

export const CONNECTION_FAILED_MESSAGE = 'Chat bağlantısı kurulamadı. Sayfayı yenileyip tekrar dene.';

/** Chat wording for backend codes (REST, handshake refusals, acks and socket `error` events). */
export const CHAT_ERROR_MESSAGES: Record<string, string> = {
  PHASE_NOT_OPEN: CHAT_CLOSED_MESSAGE,
  MATCH_NOT_FOUND: 'Sana ait bir eşleşme bulunamadı, bu yüzden chat odan yok.',
  PARTICIPANT_NOT_FOUND: 'Katılımcı kaydın bulunamadı, bu yüzden chat odana bağlanılamadı.',
  INVALID_MESSAGE_DATA: `Mesajın gönderilemedi: mesaj boş olamaz ve en fazla ${MAX_MESSAGE_LENGTH} karakter olabilir.`,
  [MATCH_CHANGED_CODE]: MATCH_CHANGED_CONNECTING,
  DB_SAVE_ERROR: 'Mesajın kaydedilemedi. Lütfen tekrar gönder.',
  RATE_LIMITED: 'Çok hızlı mesaj gönderiyorsun. Birkaç saniye bekleyip tekrar dene.',
  INVALID_SOCKET_STATE: 'Bağlantıda bir sorun oluştu. Sayfayı yenileyip tekrar dene.',
  [ACK_TIMEOUT_CODE]: 'Sunucudan cevap gelmedi. Bağlantını kontrol edip tekrar dene.',
  [NOT_CONNECTED_CODE]: 'Bağlantın yok. Bağlantı gelince tekrar dene.',
  // Token refusals that remain after one refresh-and-reconnect attempt.
  UNAUTHORIZED: CONNECTION_FAILED_MESSAGE,
  NO_ACCESS_TOKEN: CONNECTION_FAILED_MESSAGE,
  INTERNAL_SERVER_ERROR: 'Chat sunucusunda bir sorun oluştu. Lütfen biraz sonra tekrar dene.',
  UNKNOWN_ERROR: CONNECTION_FAILED_MESSAGE,
};

/** Refusals of a message after which the server closes the connection. */
export const CLOSING_ERROR_CODES = new Set(['PHASE_NOT_OPEN', 'ACCOUNT_SUSPENDED']);
