import { describe, expect, it } from 'vitest';
import { describeAdded, describeRemoved, parseWordList, wordListBody } from './wordList';

describe('parseWordList', () => {
  it('links the spellings after "=" to the answer before it', () => {
    expect(parseWordList('Elektronik ve Haberleşme Mühendisliği = EHB,  Elektronik ; Haberleşme')).toEqual([
      { word: 'Elektronik ve Haberleşme Mühendisliği', aliases: ['EHB', 'Elektronik', 'Haberleşme'] },
    ]);
  });

  it('mixes plain words with linked ones and ignores empty parts', () => {
    expect(parseWordList('elma, armut\n\nKivi = kiwi\nMuz =\n')).toEqual([
      'elma',
      'armut',
      { word: 'Kivi', aliases: ['kiwi'] },
      'Muz',
    ]);
  });
});

describe('wordListBody', () => {
  it('sends text when there are no aliases, so older servers keep working', () => {
    expect(wordListBody('elma, armut')).toEqual({ text: 'elma, armut' });
    expect(wordListBody('Kivi = kiwi')).toEqual({ words: [{ word: 'Kivi', aliases: ['kiwi'] }] });
  });
});

describe('result texts', () => {
  it('names the spellings that were converted or could not be linked', () => {
    expect(describeAdded({ added: 3 })).toBe('3 kelime eklendi.');
    expect(describeAdded({ added: 0, skipped: 2 })).toBe(
      '0 kelime eklendi; 2 kelime eklenmedi (zaten var ya da geçersiz).'
    );
    expect(
      describeAdded({ added: 1, skipped: 1, aliasesAdded: 2, converted: ['EHB'], conflicts: ['Elektrik'] })
    ).toBe('1 kelime ve 2 alternatif eklendi; alternatife çevrilen: EHB; bağlanamayan: Elektrik.');
  });

  it('counts the aliases deleted with their answers', () => {
    expect(describeRemoved({ removed: 2 })).toBe('2 kelime silindi.');
    expect(describeRemoved({ removed: 1, aliasesRemoved: 4 })).toBe('1 kelime ve 4 alternatif silindi.');
  });
});
