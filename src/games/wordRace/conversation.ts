import type { Slot, TypedWords, WordRaceMiss, WordRaceMove } from './types';

export interface WordMessage {
  key: string;
  by: Slot;
  word: string;
  correct: boolean;
  /** Refused only because the answer was already said. */
  used?: boolean;
  /** How an accepted word was typed, when that is not how the answer is written. */
  typed?: string;
}

const TURKISH: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };
/** Case, accents, spaces and punctuation left out, like the backend's `normalizeWord`. */
const spellingKey = (word: string) =>
  word
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşü]/g, (letter) => TURKISH[letter])
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '');

/**
 * Whether an accepted word was typed differently enough to mention: a typo, a missing word or an
 * alternative spelling ("Tarkn" → "Tarkan"), but not "cilek" → "Çilek".
 */
export const isOtherSpelling = (typed: string, answer: string): boolean =>
  spellingKey(typed) !== spellingKey(answer);

/** Accepted and refused words as one conversation, oldest first. */
export function toConversation(
  moves: WordRaceMove[],
  misses: WordRaceMiss[],
  typed: TypedWords = {}
): WordMessage[] {
  const messages: WordMessage[] = [];
  const addMisses = (afterMoves: number) =>
    misses.forEach((miss, index) => {
      if (miss.afterMoves === afterMoves)
        messages.push({
          key: `miss-${index}`,
          by: miss.by,
          word: miss.word,
          correct: false,
          used: miss.used,
        });
    });
  addMisses(0);
  moves.forEach((move, index) => {
    messages.push({ key: `move-${index}`, by: move.by, word: move.word, correct: true, typed: typed[index] });
    addMisses(index + 1);
  });
  return messages;
}
