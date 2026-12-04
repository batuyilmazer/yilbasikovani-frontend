import { describe, expect, it } from 'vitest';
import { ApiException } from './apiFetch';
import {
  GENERIC_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  describeApiError,
  getEmailTokenProblem,
} from './errorMessages';

describe('describeApiError', () => {
  it('uses the page wording for known codes', () => {
    const error = new ApiException(401, 'INVALID_CREDENTIALS', 'Unauthorized');
    expect(describeApiError(error, { INVALID_CREDENTIALS: 'E-posta veya şifre hatalı.' })).toBe(
      'E-posta veya şifre hatalı.'
    );
  });

  it('does not show English validation details', () => {
    const error = new ApiException(400, 'VALIDATION_ERROR', 'Validation failed', [
      { path: ['password'], message: 'Too small: expected string to have >=8 characters' },
    ]);
    expect(describeApiError(error)).toBe('Girdiğin bilgilerden bazıları geçersiz. Kontrol edip tekrar dene.');
  });

  it('mentions the wait when a 429 carries Retry-After', () => {
    expect(describeApiError(new ApiException(429, 'RATE_LIMITED', 'Too many', undefined, 300))).toBe(
      'Çok fazla deneme yaptın. Lütfen 5 dakika sonra tekrar dene.'
    );
    expect(describeApiError(new ApiException(429, 'RATE_LIMITED', 'Too many'))).toBe(
      'Çok fazla deneme yaptın. Lütfen birkaç dakika bekleyip tekrar dene.'
    );
  });

  it.each([
    ['ACCOUNT_LOCKED', 403, /15 dakikalığına kilitlendi/],
    ['ACCOUNT_SUSPENDED', 403, /askıya alındı/],
    ['EMAIL_ALREADY_VERIFIED', 409, /zaten doğrulanmış/],
    ['ANSWER_ALREADY_EXISTS', 409, /zaten cevapladın/],
  ])('words %s', (code, status, expected) => {
    expect(describeApiError(new ApiException(status, code, 'English text'))).toMatch(expected);
  });

  it('words known backend codes in Turkish unless the page overrides them', () => {
    const error = new ApiException(400, 'PHASE_NOT_OPEN', 'MATCHED_PHASE phases are not open');
    expect(describeApiError(error)).toBe('Bu işlem etkinliğin şu anki aşamasında kullanılamıyor.');
    expect(describeApiError(error, { PHASE_NOT_OPEN: 'Kayıtlar şu anda kapalı.' })).toBe(
      'Kayıtlar şu anda kapalı.'
    );
  });

  it('never shows the English backend message: falls back to the status, then a generic text', () => {
    expect(describeApiError(new ApiException(500, 'X', 'Internal Server Error'))).toBe(
      'Sunucuda bir sorun oluştu. Lütfen biraz sonra tekrar dene.'
    );
    expect(describeApiError(new ApiException(418, 'X', 'teapot'))).toBe(GENERIC_ERROR_MESSAGE);
    expect(describeApiError(new Error('boom'))).toBe(GENERIC_ERROR_MESSAGE);
  });

  it('tells a missing connection apart', () => {
    expect(describeApiError(new TypeError('Failed to fetch'))).toBe(NETWORK_ERROR_MESSAGE);
  });
});

describe('getEmailTokenProblem', () => {
  it.each([
    [new ApiException(400, 'BAD_REQUEST', 'Token used'), 'used'],
    [new ApiException(400, 'BAD_REQUEST', 'Token expired'), 'expired'],
    [new ApiException(400, 'BAD_REQUEST', 'Token invalid'), 'expired'],
    [new ApiException(401, 'UNAUTHORIZED', 'Nope'), 'unauthorized'],
    [new ApiException(500, 'X', 'boom'), null],
    [new TypeError('offline'), null],
  ])('%s -> %s', (error, expected) => {
    expect(getEmailTokenProblem(error)).toBe(expected);
  });
});
