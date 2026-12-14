import type { Slot, WordRaceMiss, WordRaceMove } from './types';

export interface WordMessage {
  key: string;
  by: Slot;
  word: string;
  correct: boolean;
  /** Refused only because the answer was already said. */
  used?: boolean;
}

/** Accepted and refused words as one conversation, oldest first. */
export function toConversation(moves: WordRaceMove[], misses: WordRaceMiss[]): WordMessage[] {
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
    messages.push({ key: `move-${index}`, by: move.by, word: move.word, correct: true });
    addMisses(index + 1);
  });
  return messages;
}
