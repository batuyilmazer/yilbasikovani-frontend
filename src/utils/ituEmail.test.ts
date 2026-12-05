import { describe, expect, it } from 'vitest';
import { isItuEmail, normalizeEmail } from './ituEmail';

describe('ituEmail', () => {
  it('normalizes case and spaces', () => {
    expect(normalizeEmail('  Ad.Soyad@ITU.EDU.TR ')).toBe('ad.soyad@itu.edu.tr');
  });

  it('accepts İTÜ addresses in any case', () => {
    expect(isItuEmail('ad@itu.edu.tr')).toBe(true);
    expect(isItuEmail('Ad@ITU.edu.tr ')).toBe(true);
  });

  it('rejects other domains and a bare domain', () => {
    expect(isItuEmail('ad@gmail.com')).toBe(false);
    expect(isItuEmail('ad@itu.edu.tr.evil.com')).toBe(false);
    expect(isItuEmail('@itu.edu.tr')).toBe(false);
  });
});
