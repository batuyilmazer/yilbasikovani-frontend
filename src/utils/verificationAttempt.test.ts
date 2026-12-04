import { afterEach, describe, expect, it } from 'vitest';
import {
  clearVerificationAttempt,
  hasAttemptedVerification,
  markVerificationAttempted,
  unverifiedLabel,
} from './verificationAttempt';

describe('verificationAttempt', () => {
  afterEach(() => localStorage.clear());

  it('is not attempted until marked', () => {
    expect(hasAttemptedVerification('a@itu.edu.tr')).toBe(false);
    markVerificationAttempted('a@itu.edu.tr');
    expect(hasAttemptedVerification('A@itu.edu.tr ')).toBe(true);
    expect(hasAttemptedVerification('b@itu.edu.tr')).toBe(false);
  });

  it('clears the flag for a new registration', () => {
    markVerificationAttempted('a@itu.edu.tr');
    clearVerificationAttempt('a@itu.edu.tr');
    expect(hasAttemptedVerification('a@itu.edu.tr')).toBe(false);
  });

  it('ignores a missing address', () => {
    markVerificationAttempted(undefined);
    expect(hasAttemptedVerification(undefined)).toBe(false);
  });

  it('words the status by attempt', () => {
    expect(unverifiedLabel(false)).toBe('doğrulanmadı');
    expect(unverifiedLabel(true)).toBe('doğrulanamadı');
  });
});
