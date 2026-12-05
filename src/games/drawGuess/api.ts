import { apiFetch } from '../../api/apiFetch';
import type { Drawing, DrawGuessItem, DrawGuessPage } from './types';

/** Both directions of the match's drawings, newest first. */
export function listDrawings(page = 1, pageSize = 20): Promise<DrawGuessPage> {
  return apiFetch<DrawGuessPage>(`/games/draw-guess?page=${page}&pageSize=${pageSize}`);
}

/** Sends a drawing to the match. DRAWING_PENDING while the last one waits for a guess. */
export async function createDrawing(answer: string, drawing: Drawing): Promise<DrawGuessItem> {
  const { item } = await apiFetch<{ item: DrawGuessItem }>('/games/draw-guess', {
    method: 'POST',
    body: { answer, drawing },
  });
  return item;
}

/** The one guess; the answer is revealed in the returned item. */
export async function submitGuess(id: string, guess: string): Promise<DrawGuessItem> {
  const { item } = await apiFetch<{ item: DrawGuessItem }>(
    `/games/draw-guess/${encodeURIComponent(id)}/guess`,
    { method: 'POST', body: { guess } }
  );
  return item;
}
