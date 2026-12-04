import { describe, expect, it } from 'vitest';
import { NICKNAME_NOT_ALLOWED_TEXT, foldForCompare, validateNickname } from './nickname';

describe('validateNickname', () => {
  it('accepts letters (Turkish too), digits, _ . -', () => {
    expect(validateNickname('Kar_Tanesi.42-ğ')).toBeNull();
  });

  it('checks the length after trimming', () => {
    expect(validateNickname('  ab ')).toMatch(/en az 3/);
    expect(validateNickname('a'.repeat(21))).toMatch(/en fazla 20/);
  });

  it('refuses spaces and other characters', () => {
    expect(validateNickname('kar tanesi')).toMatch(/Yalnızca/);
    expect(validateNickname('kar@tanesi')).toMatch(/Yalnızca/);
  });

  it('refuses reserved names in any case', () => {
    expect(validateNickname('ADMİN')).toBe(NICKNAME_NOT_ALLOWED_TEXT);
    expect(validateNickname('Secret.Santa')).toBe(NICKNAME_NOT_ALLOWED_TEXT);
  });

  it('refuses the real first or last name', () => {
    expect(validateNickname('ayseKral', ['Ayşe Nur', 'Yılmaz'])).toMatch(/gerçek adını/);
    expect(validateNickname('yilmaz_42', ['Ayşe', 'Yılmaz'])).toMatch(/gerçek adını/);
    expect(validateNickname('kartanesi', ['Ayşe', 'Yılmaz'])).toBeNull();
  });

  it('ignores names shorter than 3 letters', () => {
    expect(validateNickname('Alican', ['Al'])).toBeNull();
  });
});

describe('foldForCompare', () => {
  it('folds Turkish letters and drops symbols', () => {
    expect(foldForCompare('Çığ-Öşü.İ')).toBe('cigosui');
  });
});
