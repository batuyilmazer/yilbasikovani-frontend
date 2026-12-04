import { apiFetch } from '../../api/apiFetch';
import type { WordRaceHistoryResponse } from './types';

export const HISTORY_PAGE_SIZE = 10;

/** The player's finished games, newest first. */
export function getWordRaceHistory(page = 1, pageSize = HISTORY_PAGE_SIZE): Promise<WordRaceHistoryResponse> {
  return apiFetch<WordRaceHistoryResponse>(`/games/word-race/history?page=${page}&pageSize=${pageSize}`);
}
