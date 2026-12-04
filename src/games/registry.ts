/** Routes of the games. Push notifications open these paths too (backend `url`), so keep them in step. */
export const GAMES_PATH = '/games';
export const WORD_RACE_PATH = `${GAMES_PATH}/word-race`;

/** The backend feature flag (GET /features) behind each minigame id of MINIGAMES. */
export const MINIGAME_FEATURES: Record<string, 'game.wordRace' | 'game.drawChain'> = {
  'word-race': 'game.wordRace',
};
