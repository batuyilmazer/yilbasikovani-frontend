import { describe, expect, it } from 'vitest';
import { ApiException } from './apiFetch';
import { GENERIC_ERROR_MESSAGE, describeApiError, getEmailTokenProblem } from './errorMessages';

describe('describeApiError', () => {
  it('uses the page wording for known codes', () => {
    const error = new ApiException(401, 'INVALID_CREDENTIALS', 'Unauthorized');
    expect(describeApiError(error, { INVALID_CREDENTIALS: 'E-posta veya şifre hatalı.' })).toBe(
      'E-posta veya şifre hatalı.'
    );
  });

  it('joins validation details', () => {
    const error = new ApiException(400, 'VALIDATION_ERROR', 'Invalid', [
      { path: ['email'], message: 'E-posta geçersiz.' },
      { path: ['password'], message: 'Şifre kısa.' },
    ]);
    expect(describeApiError(error)).toBe('E-posta geçersiz. Şifre kısa.');
  });

  it('words known backend codes in Turkish unless the page overrides them', () => {
    const error = new ApiException(400, 'PHASE_NOT_OPEN', 'MATCHED_PHASE phases are not open');
    expect(describeApiError(error)).toBe('Bu işlem etkinliğin şu anki aşamasında kullanılamıyor.');
    expect(describeApiError(error, { PHASE_NOT_OPEN: 'Kayıtlar şu anda kapalı.' })).toBe(
      'Kayıtlar şu anda kapalı.'
    );
  });

  it('falls back to the backend message, then to a generic one', () => {
    expect(describeApiError(new ApiException(500, 'X', 'Sunucu hatası.'))).toBe('Sunucu hatası.');
    expect(describeApiError(new ApiException(500, 'X', ''))).toBe(GENERIC_ERROR_MESSAGE);
    expect(describeApiError(new TypeError('Failed to fetch'))).toBe(GENERIC_ERROR_MESSAGE);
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
