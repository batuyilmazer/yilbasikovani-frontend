/**
 * Word race wire format (`/games` socket, `wordRace:*` events) and REST history.
 * Two ways in: an invite to the Secret Santa match (MATCH) or the stranger queue (RANDOM,
 * nickname required).
 * Contract: docs/backend/yeni-ozellikler-2026-12.md §6.1. Times are server-clock milliseconds.
 */

export type Slot = 0 | 1;
export type WordRaceMode = 'MATCH' | 'RANDOM';
export type WordRaceEndReason = 'TIMEOUT' | 'FORFEIT' | 'DISCONNECT' | 'ABORTED';
export type WordRaceResult = 'WIN' | 'LOSS' | 'ABORTED';

export interface WordRaceMove {
  by: Slot;
  word: string;
}

/** Sent in `wordRace:start`, `wordRace:move` and `wordRace:state`. */
export interface WordRaceStatePayload {
  gameId: string;
  mode: WordRaceMode;
  topic: { id: string; name: string };
  /** This player's slot; slot 0's edge is -1, slot 1's is +1. */
  you: Slot;
  /** Whose turn it is; the bar moves towards that player's edge. */
  turn: Slot;
  /** Bar position at `serverNow`, in [-1, 1]. */
  pos: number;
  /** Bar speed in units per second (centre to edge is 1). */
  speed: number;
  turnStartedAt: number;
  /** When the bar reaches the edge of the player whose turn it is. */
  deadline: number;
  serverNow: number;
  moves: WordRaceMove[];
}

/** Who the opponent is: the Secret Santa match (MATCH mode) or a stranger shown by nickname (RANDOM). */
export type WordRaceOpponent = { partner: true } | { nickname: string | null };

/** `wordRace:start` adds the opponent to the state. */
export interface WordRaceStartPayload extends WordRaceStatePayload {
  opponent: WordRaceOpponent;
}

export interface WordRaceEndPayload {
  gameId: string;
  reason: WordRaceEndReason;
  result: WordRaceResult;
  moves: WordRaceMove[];
}

export interface WordRaceInvitedPayload {
  inviteId: string;
  from: 'partner';
  expiresAt: number;
}

/** One finished game in `GET /games/word-race/history`. */
export interface WordRaceHistoryItem {
  id: string;
  mode: WordRaceMode;
  topic: string;
  result: WordRaceResult;
  endReason: WordRaceEndReason | null;
  moveCount: number;
  opponent: WordRaceOpponent;
  startedAt: string;
  endedAt: string | null;
}

export interface WordRaceHistoryResponse {
  items: WordRaceHistoryItem[];
  pagination: { page: number; pageSize: number; total: number };
}
