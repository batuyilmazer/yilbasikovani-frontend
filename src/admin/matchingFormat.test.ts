import { describe, expect, it } from 'vitest';
import { answerLabel, formatScore, hobbyList, questionTitle } from './matchingFormat';

describe('matchingFormat', () => {
  it('formats points and missing scores', () => {
    expect(formatScore(23.456)).toBe('23.5');
    expect(formatScore(0)).toBe('0.0');
    expect(formatScore(null)).toBe('—');
    expect(formatScore(undefined)).toBe('—');
  });

  it('shows hobby labels and keeps unknown keys', () => {
    expect(hobbyList(['film-sinema', 'kedi'])).toBe('Film & Sinema, Kedi Bakmak');
    expect(hobbyList(['unknown-key'])).toBe('unknown-key');
    expect(hobbyList([])).toBe('—');
    expect(hobbyList(undefined)).toBe('—');
  });

  it('maps test1..test10 to questions 2–11 and their options', () => {
    expect(questionTitle('test1')).toMatch(/^S2 · Akşam/);
    expect(questionTitle('test10')).toMatch(/^S11 · /);
    expect(questionTitle('test11')).toBe('test11');
    expect(answerLabel('test1', '3')).toBe('3. Taksim');
    expect(answerLabel('test1', '9')).toBe('9');
    expect(answerLabel('bogus', '1')).toBe('1');
  });
});
