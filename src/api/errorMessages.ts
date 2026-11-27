import { ApiException } from './apiFetch';

export const GENERIC_ERROR_MESSAGE = 'Bir hata oluştu. Lütfen tekrar deneyin.';

/** Turkish wording for backend codes whose message is English. Pages can override via `byCode`. */
const DEFAULT_CODE_MESSAGES: Record<string, string> = {
  PHASE_NOT_OPEN: 'Bu işlem etkinliğin şu anki aşamasında kullanılamıyor.',
  REGISTRATION_CLOSED: 'Kayıtlar şu anda kapalı.',
  EMAIL_IN_USE: 'Bu e-posta zaten kullanılıyor.',
  MATCH_NOT_FOUND: 'Sana ait bir eşleşme bulunamadı.',
  QUESTION_NOT_FOUND: 'Soru bulunamadı.',
  ANSWER_ALREADY_EXISTS: 'Bu soruyu zaten cevapladın.',
  ACCOUNT_DELETION_NOT_ALLOWED:
    'Eşleşmeler yapıldıktan sonra hesap silinemez. Sorun yaşıyorsan organizatörlerle iletişime geç.',
};

/**
 * User-facing text for an error from the API.
 * - `byCode` lets a page word known backend codes for its own context.
 * - Known backend codes get a default Turkish text.
 * - VALIDATION_ERROR shows the backend's field messages.
 * - Otherwise the backend message or a generic fallback is used.
 */
export function describeApiError(error: unknown, byCode: Record<string, string> = {}): string {
  if (!(error instanceof ApiException)) return GENERIC_ERROR_MESSAGE;
  const custom = byCode[error.code] ?? DEFAULT_CODE_MESSAGES[error.code];
  if (custom) return custom;
  if (error.code === 'VALIDATION_ERROR' && error.details?.length) {
    return error.details.map((d) => d.message).join(' ');
  }
  return error.message || GENERIC_ERROR_MESSAGE;
}

export type EmailTokenProblem = 'used' | 'expired' | 'unauthorized';

/**
 * Why an e-mail link token (verification, password reset) was refused.
 * The backend reports used/expired tokens only in the message text, so this is the one
 * place that matches on it; switch to error codes here once the backend sends them.
 */
export function getEmailTokenProblem(error: unknown): EmailTokenProblem | null {
  if (!(error instanceof ApiException)) return null;
  if (error.message.includes('Token used')) return 'used';
  if (error.message.includes('expired') || error.message.includes('invalid')) return 'expired';
  if (error.code === 'UNAUTHORIZED') return 'unauthorized';
  return null;
}
