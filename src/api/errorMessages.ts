import { ApiException } from './apiFetch';

export const GENERIC_ERROR_MESSAGE = 'Bir hata oluştu. Lütfen tekrar deneyin.';

/**
 * User-facing text for an error from the API.
 * - `byCode` lets a page word known backend codes for its own context.
 * - VALIDATION_ERROR shows the backend's field messages.
 * - Otherwise the backend message (already Turkish) or a generic fallback is used.
 */
export function describeApiError(error: unknown, byCode: Record<string, string> = {}): string {
  if (!(error instanceof ApiException)) return GENERIC_ERROR_MESSAGE;
  const custom = byCode[error.code];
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
