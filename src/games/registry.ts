/** Routes of the games. Push notifications open these paths too (backend `url`), so keep them in step. */
export const GAMES_PATH = '/games';
export const WORD_RACE_PATH = `${GAMES_PATH}/word-race`;
export const DRAW_GUESS_PATH = `${GAMES_PATH}/draw-guess`;

/** The backend feature flag (GET /features) behind each minigame id of MINIGAMES. */
export const MINIGAME_FEATURES: Record<string, 'game.wordRace' | 'game.drawGuess'> = {
  'word-race': 'game.wordRace',
  'draw-guess': 'game.drawGuess',
};
