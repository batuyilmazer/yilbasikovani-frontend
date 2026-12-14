import { describe, expect, it } from 'vitest';
import { isOtherSpelling, toConversation } from './conversation';

describe('toConversation', () => {
  it('puts refused words where they were said', () => {
    const messages = toConversation(
      [
        { by: 0, word: 'Elma' },
        { by: 1, word: 'Armut' },
      ],
      [
        { by: 0, word: 'masa', afterMoves: 0 },
        { by: 1, word: 'elma', afterMoves: 1 },
        { by: 1, word: 'kalem', afterMoves: 1 },
      ]
    );
    expect(messages.map(({ word, correct }) => [word, correct])).toEqual([
      ['masa', false],
      ['Elma', true],
      ['elma', false],
      ['kalem', false],
      ['Armut', true],
    ]);
    expect(new Set(messages.map((message) => message.key)).size).toBe(messages.length);
  });

  it('says how an accepted word was typed', () => {
    const messages = toConversation(
      [
        { by: 0, word: 'Elma' },
        { by: 1, word: 'Tarkan' },
      ],
      [],
      { 1: 'Tarkn' }
    );
    expect(messages.map((message) => message.typed)).toEqual([undefined, 'Tarkn']);
  });
});

describe('isOtherSpelling', () => {
  it('ignores case, Turkish letters, spaces and punctuation', () => {
    expect(isOtherSpelling('cig kofte', 'Çiğ Köfte')).toBe(false);
    expect(isOtherSpelling('INCIR', 'İncir')).toBe(false);
    expect(isOtherSpelling('yabanmersini', 'Yaban mersini')).toBe(false);
  });

  it('notices typos and alternative spellings', () => {
    expect(isOtherSpelling('Tarkn', 'Tarkan')).toBe(true);
    expect(isOtherSpelling('EHB', 'Elektronik ve Haberleşme Mühendisliği')).toBe(true);
  });
});
