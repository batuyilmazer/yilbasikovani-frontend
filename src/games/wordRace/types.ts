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

/**
 * A refused word: this player's from the ack of `wordRace:word`, the opponent's from
 * `wordRace:attempt`. The server does not store them, so they are gone after a reload.
 */
export interface WordRaceMiss {
  by: Slot;
  word: string;
  /** The answer itself is right but was already said, perhaps in another spelling. */
  used?: boolean;
  /** How many accepted words there were when it was sent: its place in the conversation. */
  afterMoves: number;
}

/**
 * `wordRace:attempt` (backend #38): what the opponent typed on their turn, sent only to the other
 * player. An accepted one is followed by the usual `wordRace:move`. Attempts with profanity are
 * never sent.
 */
export type WordRaceAttempt = { gameId: string; by: Slot; word: string; serverNow: number } & (
  { accepted: true; answer: string } | { accepted: false; code: string }
);

/** What was typed for an accepted word, by its index in `moves`, when it differs from the answer. */
export type TypedWords = Readonly<Record<number, string>>;

/** Who the opponent is: the Secret Santa match (MATCH mode) or a stranger shown by nickname (RANDOM). */
export type WordRaceOpponent = { partner: true } | { nickname: string | null };

/** Sent in `wordRace:start`, `wordRace:move` and `wordRace:state`. */
export interface WordRaceStatePayload {
  gameId: string;
  mode: WordRaceMode;
  topic: { id: string; name: string };
  /** This player's slot; slot 0's edge is -1, slot 1's is +1. */
  you: Slot;
  /** Sent in every state since backend #19; older servers sent it only in `wordRace:start`. */
  opponent?: WordRaceOpponent;
  /**
   * End of the countdown before the first turn: until then the bar stands still and words are
   * refused (GAME_NOT_STARTED). Missing on servers without the countdown.
   */
  startsAt?: number;
  /** Whose turn it is; the bar moves towards that player's edge. */
  turn: Slot;
  /**
   * Bar position at `serverNow`, in [-1, 1]. At time t (server clock) the bar is at
   * `pos + edge(turn) × speed × max(0, t − max(serverNow, startsAt))`.
   */
  pos: number;
  /** Bar speed in units per second (centre to edge is 1). */
  speed: number;
  turnStartedAt: number;
  /** When the bar reaches the edge of the player whose turn it is. */
  deadline: number;
  serverNow: number;
  moves: WordRaceMove[];
}

/** `wordRace:start` always carries the opponent. */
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
  serverNow?: number;
}

/** A pending invite as listed in the `wordRace:state` ack. */
export interface WordRacePendingInvite {
  inviteId: string;
  expiresAt: number;
}

/** Why an invite closed (`wordRace:inviteClosed`, sent to both sides). */
export type WordRaceInviteCloseReason = 'EXPIRED' | 'CANCELLED' | 'DECLINED' | 'ACCEPTED';

/** The `wordRace:state` ack: the running game plus the lobby (queue and invites). */
export interface WordRaceStateAck {
  state: WordRaceStatePayload | null;
  queued?: boolean;
  queueExpiresAt?: number | null;
  incomingInvite?: WordRacePendingInvite | null;
  outgoingInvite?: WordRacePendingInvite | null;
  serverNow?: number;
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
