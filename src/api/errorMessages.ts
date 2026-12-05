import { ApiException } from './apiFetch';

export const GENERIC_ERROR_MESSAGE = 'Bir şeyler ters gitti. Lütfen biraz sonra tekrar dene.';
export const NETWORK_ERROR_MESSAGE = 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene.';

/**
 * Turkish text for every backend code a user can run into. Backend messages are English
 * and meant for developers, so they are never shown. Pages word codes for their own
 * context with `byCode`; anything missing here falls back to a text for the HTTP status.
 */
const CODE_MESSAGES: Record<string, string> = {
  // Account and sign-in
  INVALID_CREDENTIALS: 'E-posta adresin ya da şifren hatalı.',
  ACCOUNT_LOCKED:
    'Art arda çok fazla hatalı şifre girildi. Güvenliğin için hesabın 15 dakikalığına kilitlendi. Biraz bekleyebilir ya da şifreni sıfırlayabilirsin.',
  ACCOUNT_SUSPENDED:
    'Hesabın askıya alındı. Bir yanlışlık olduğunu düşünüyorsan organizatörlerle iletişime geç.',
  ACCOUNT_DELETED: 'Bu hesap silindi.',
  EMAIL_IN_USE: 'Bu e-posta adresiyle zaten bir hesap var. Giriş yapmayı dene.',
  EMAIL_ALREADY_VERIFIED: 'E-posta adresin zaten doğrulanmış.',
  EMAIL_NOT_VERIFIED: 'Bunun için önce e-posta adresini doğrulaman gerekiyor.',
  ACCOUNT_DELETION_NOT_ALLOWED:
    'Kayıtlar kapandıktan sonra çekilişten ayrılamazsın. Sorun yaşıyorsan organizatörlerle iletişime geç.',
  UNAUTHORIZED: 'Oturumunun süresi doldu. Lütfen tekrar giriş yap.',
  NO_ACCESS_TOKEN: 'Oturumunun süresi doldu. Lütfen tekrar giriş yap.',
  REFRESH_FAILED: 'Oturumunun süresi doldu. Lütfen tekrar giriş yap.',
  FORBIDDEN: 'Bu işlem için yetkin yok.',

  // Event phase and features
  PHASE_NOT_OPEN: 'Bu işlem etkinliğin şu anki aşamasında kullanılamıyor.',
  FEATURE_DISABLED: 'Bu özellik şu anda kapalı.',
  GLOBAL_SETTINGS_NOT_SET: 'Etkinlik bilgileri henüz hazır değil. Lütfen biraz sonra tekrar dene.',

  // Match and discovery questions
  MATCH_NOT_FOUND: 'Sana ait bir eşleşme bulunamadı.',
  PARTICIPANT_NOT_FOUND: 'Katılımcı kaydın bulunamadı.',
  QUESTION_NOT_FOUND: 'Bu soru artık listede yok. Sayfayı yenileyip başka bir soru seçebilirsin.',
  ANSWER_ALREADY_EXISTS: 'Bu soruyu zaten cevapladın.',
  REPORT_ALREADY_EXISTS: 'Bu konuda zaten bir bildirimin var. Ekibimiz inceliyor.',

  // Request problems
  RATE_LIMITED: 'Çok fazla deneme yaptın. Lütfen birkaç dakika bekleyip tekrar dene.',
  VALIDATION_ERROR: 'Girdiğin bilgilerden bazıları geçersiz. Kontrol edip tekrar dene.',
  BAD_REQUEST: 'İstek işlenemedi. Sayfayı yenileyip tekrar dene.',
  PAYLOAD_TOO_LARGE: 'Gönderdiğin içerik çok uzun.',
  NOT_FOUND: 'Aradığın şey bulunamadı.',
  CONFLICT: 'Bu işlem şu anki durumla çakışıyor. Sayfayı yenileyip tekrar dene.',
  INTERNAL_SERVER_ERROR: 'Sunucuda bir sorun oluştu. Lütfen biraz sonra tekrar dene.',
  INTERNAL_ERROR: 'Sunucuda bir sorun oluştu. Lütfen biraz sonra tekrar dene.',
};

/** Wording for `POST /auth/2fa` (verification mail): at most 3 mails per 15 minutes. */
export const VERIFY_MAIL_ERRORS: Record<string, string> = {
  RATE_LIMITED: 'Çok fazla doğrulama maili istendi. 15 dakika sonra tekrar dene.',
};

/** Text for an HTTP status when the code is unknown. */
export function statusMessage(status: number): string {
  if (status === 401) return CODE_MESSAGES.UNAUTHORIZED;
  if (status === 403) return CODE_MESSAGES.FORBIDDEN;
  if (status === 404) return CODE_MESSAGES.NOT_FOUND;
  if (status === 409) return CODE_MESSAGES.CONFLICT;
  if (status === 413) return CODE_MESSAGES.PAYLOAD_TOO_LARGE;
  if (status === 429) return CODE_MESSAGES.RATE_LIMITED;
  if (status >= 500) return CODE_MESSAGES.INTERNAL_SERVER_ERROR;
  if (status === 400) return CODE_MESSAGES.BAD_REQUEST;
  return GENERIC_ERROR_MESSAGE;
}

/** "3 dakika sonra" style wait text for a Retry-After value in seconds. */
function waitText(seconds: number): string {
  if (seconds < 60) return 'birkaç saniye sonra';
  return `${Math.ceil(seconds / 60)} dakika sonra`;
}

/** True when the request never reached the server (offline, DNS, CORS, timeout). */
export const isNetworkError = (error: unknown): boolean => error instanceof TypeError;

/**
 * User-facing text for an error from the API.
 * Order: the page's `byCode` wording, the default text for the code, then a text for
 * the HTTP status. A request that never reached the server gets the network text.
 */
export function describeApiError(error: unknown, byCode: Record<string, string> = {}): string {
  if (!(error instanceof ApiException)) {
    return isNetworkError(error) ? NETWORK_ERROR_MESSAGE : GENERIC_ERROR_MESSAGE;
  }
  const custom = byCode[error.code];
  if (custom) return custom;
  if (error.code === 'RATE_LIMITED' && error.retryAfterSeconds) {
    return `Çok fazla deneme yaptın. Lütfen ${waitText(error.retryAfterSeconds)} tekrar dene.`;
  }
  return CODE_MESSAGES[error.code] ?? statusMessage(error.status);
}

/** Text for a socket error code (`{ code, message }` from `connect_error.data` or `error`). */
export function describeErrorCode(code: string, byCode: Record<string, string> = {}): string {
  return byCode[code] ?? CODE_MESSAGES[code] ?? GENERIC_ERROR_MESSAGE;
}

export const hasErrorCode = (error: unknown, ...codes: string[]): boolean =>
  error instanceof ApiException && codes.includes(error.code);

export type EmailTokenProblem = 'used' | 'expired' | 'unauthorized';

/**
 * Why an e-mail link token (verification, password reset) was refused.
 * The backend tells used and expired tokens apart only in the message text
 * ("Token used.", "Token is invalid or expired."), so this is the one place that reads it.
 */
export function getEmailTokenProblem(error: unknown): EmailTokenProblem | null {
  if (!(error instanceof ApiException)) return null;
  if (error.message.includes('Token used')) return 'used';
  if (error.message.includes('expired') || error.message.includes('invalid')) return 'expired';
  if (error.code === 'UNAUTHORIZED') return 'unauthorized';
  return null;
}
