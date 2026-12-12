import { describe, expect, it } from 'vitest';
import { toConversation } from './conversation';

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
});
