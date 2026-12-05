/**
 * Draw-guess with the Secret Santa match (backend #18): one draws something and writes what it
 * is, the other sees the drawing and guesses once, then both see the answer and the guess.
 * REST under `/games/draw-guess`; the `/games` socket only carries `drawGuess:new` (to the
 * guesser) and `drawGuess:revealed` (to the artist), both `{ item }`.
 */

/** A vector drawing on a logical 400×300 canvas; every client scales it to its own screen. */
export interface Drawing {
  strokes: Stroke[];
}

export interface Stroke {
  /** `#rrggbb` */
  color: string;
  /** Line width in canvas units, 1–40. */
  size: number;
  /** [x, y] points, 0 ≤ x ≤ 400, 0 ≤ y ≤ 300. */
  points: [number, number][];
}

export type DrawGuessRole = 'ARTIST' | 'GUESSER';
export type DrawGuessStatus = 'WAITING_GUESS' | 'REVEALED';

/** One drawing as this user sees it: the answer stays hidden from the guesser until they guess. */
export interface DrawGuessItem {
  id: string;
  role: DrawGuessRole;
  status: DrawGuessStatus;
  drawing: Drawing;
  answer: string | null;
  guess: string | null;
  isCorrect: boolean | null;
  createdAt: string;
  guessedAt: string | null;
}

export interface DrawGuessPage {
  items: DrawGuessItem[];
  pagination: { page: number; pageSize: number; total: number };
}
