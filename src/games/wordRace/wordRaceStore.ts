import { useSyncExternalStore } from 'react';
import type { Socket } from 'socket.io-client';
import { NOT_CONNECTED_CODE, ackErrorCode, ackRetryAfterSec, emitWithAck } from '../../api/socket';
import { createServerClock } from '../../utils/serverClock';
import { getGamesSocket, registerGameModule } from '../gamesSocket';
import type { BarMotion } from './bar';
import { isOtherSpelling } from './conversation';
import type {
  Slot,
  TypedWords,
  WordRaceAttempt,
  WordRaceEndPayload,
  WordRaceInviteCloseReason,
  WordRaceInvitedPayload,
  WordRaceMiss,
  WordRacePendingInvite,
  WordRaceMode,
  WordRaceMove,
  WordRaceOpponent,
  WordRaceStartPayload,
  WordRaceStateAck,
  WordRaceStatePayload,
} from './types';
import { createListeners } from '../../utils/listeners';

/**
 * Client state of the word race, fed by `wordRace:*` events on the shared `/games` socket.
 * Two ways in: an invite to the Secret Santa match (invite → accept) or the stranger queue
 * (`wordRace:queue`, nickname required). Times in this store are on this device's clock.
 */

export interface WordRaceGame {
  gameId: string;
  mode: WordRaceMode;
  /** From the state (or `wordRace:start` on older servers); kept across updates of the same game. */
  opponent: WordRaceOpponent;
  topic: string;
  you: Slot;
  /** Local time at which the countdown ends and the bar starts moving (0: no countdown). */
  startsAt: number;
  motion: BarMotion;
  /** Local time at which the bar reaches the edge of the player whose turn it is. */
  deadline: number;
  moves: WordRaceMove[];
  /** Both players' refused words, kept across updates of the same game (lost on a reload). */
  misses: WordRaceMiss[];
  /** How accepted words were typed, where that differs; kept like `misses`. */
  typed: TypedWords;
}

export interface WordRaceSnapshot {
  /** An invite from the partner waiting for an answer. */
  incoming: { inviteId: string; expiresAt: number } | null;
  /** This player's invite waiting for the partner. */
  outgoing: { inviteId: string; expiresAt: number } | null;
  /** What happened to the last outgoing invite, until the next one. */
  outgoingOutcome: 'declined' | 'expired' | null;
  /**
   * Error code of an accepted invite that did not become a game, until the next try. Kept here and
   * not in the invite card: the server closes the invite (`ACCEPTED`) before it refuses the game,
   * so the card is already gone when the error arrives.
   */
  startError: string | null;
  /** Waiting in the stranger queue. */
  queued: boolean;
  /** Local time at which the server gives up looking for an opponent (null: unknown). */
  queueExpiresAt: number | null;
  /**
   * Why the player is no longer in the queue: nobody came in time (`timeout`), or the server
   * dropped them while this device was disconnected (`dropped`).
   */
  queueOutcome: 'timeout' | 'dropped' | null;
  game: WordRaceGame | null;
  /** The partner dropped; they lose if they are not back by `until` (local time). */
  partnerAway: { until: number } | null;
  /** The last finished game, shown until the next one starts or the player dismisses it. */
  result:
    | (WordRaceEndPayload & {
        you: Slot;
        topic: string;
        opponent: WordRaceOpponent;
        misses: WordRaceMiss[];
        typed: TypedWords;
      })
    | null;
  /** The game ended while this device was offline, so the result was missed. */
  lostTrack: boolean;
}

const EMPTY: WordRaceSnapshot = {
  incoming: null,
  outgoing: null,
  outgoingOutcome: null,
  startError: null,
  queued: false,
  queueExpiresAt: null,
  queueOutcome: null,
  game: null,
  partnerAway: null,
  result: null,
  lostTrack: false,
};

/** Client-side code: the partner accepted, but the server never started the game. */
export const START_FAILED_CODE = 'START_FAILED';
/** How long the inviter waits for `wordRace:start` after the partner accepted. */
const START_TIMEOUT_MS = 5_000;

let snapshot: WordRaceSnapshot = EMPTY;
const changes = createListeners();
const clock = createServerClock();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function update(patch: Partial<WordRaceSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  changes.notify();
}

/** Runs `fn` at local time `at`, replacing an earlier timer with the same name. */
function timerAt(name: string, at: number, fn: () => void) {
  clearTimeout(timers.get(name));
  timers.set(
    name,
    setTimeout(
      () => {
        timers.delete(name);
        fn();
      },
      Math.max(0, at - Date.now())
    )
  );
}

function clearTimer(name: string) {
  clearTimeout(timers.get(name));
  timers.delete(name);
}

/** Before the start payload is seen (e.g. after a reload): the match, or an unnamed stranger. */
const defaultOpponent = (mode: WordRaceMode): WordRaceOpponent =>
  mode === 'MATCH' ? { partner: true } : { nickname: null };

export function toGame(
  state: WordRaceStatePayload,
  receivedAt = Date.now(),
  opponent: WordRaceOpponent = defaultOpponent(state.mode)
): WordRaceGame {
  clock.sync(state.serverNow, receivedAt);
  const startsAt = state.startsAt ? clock.toLocal(state.startsAt) : 0;
  return {
    gameId: state.gameId,
    mode: state.mode,
    opponent: state.opponent ?? opponent,
    topic: state.topic.name,
    you: state.you,
    startsAt,
    // `pos` is the position at `serverNow` (when this event was received); during the
    // countdown the bar stands still until `startsAt`.
    motion: { pos: state.pos, speed: state.speed, turn: state.turn, anchor: Math.max(receivedAt, startsAt) },
    deadline: clock.toLocal(state.deadline),
    moves: state.moves,
    misses: [],
    typed: {},
  };
}

function onState(state: WordRaceStatePayload) {
  const known = snapshot.game?.gameId === state.gameId ? snapshot.game : undefined;
  const game = {
    ...toGame(state, Date.now(), known?.opponent),
    misses: known?.misses ?? [],
    typed: known?.typed ?? {},
  };
  clearTimer('outgoing');
  clearTimer('incoming');
  clearTimer('start');
  update({
    game,
    incoming: null,
    outgoing: null,
    outgoingOutcome: null,
    startError: null,
    queued: false,
    queueExpiresAt: null,
    queueOutcome: null,
    lostTrack: false,
    result: snapshot.result?.gameId === game.gameId ? snapshot.result : null,
  });
}

function onStart(state: WordRaceStartPayload) {
  onState(state);
  update({ partnerAway: null, result: null });
  startListeners.forEach((listener) => listener());
}

function onEnd(end: WordRaceEndPayload) {
  const game = snapshot.game;
  clearTimer('partnerAway');
  // The end payload does not say which slot this player had: without the game's state
  // (e.g. it was missed while reconnecting) the result could show the wrong winner.
  if (game?.gameId !== end.gameId) {
    update({ game: null, partnerAway: null, lostTrack: true });
    return;
  }
  update({
    game: null,
    partnerAway: null,
    result: {
      ...end,
      you: game.you,
      topic: game.topic,
      opponent: game.opponent,
      misses: game.misses,
      typed: game.typed,
    },
  });
}

/** Adds a refused word to the running game, after the first `afterMoves` accepted words. */
function addMiss(by: Slot, word: string, code: string, afterMoves: number) {
  const game = snapshot.game;
  if (!game) return;
  const miss: WordRaceMiss = { by, word, used: code === 'WORD_ALREADY_USED', afterMoves };
  update({ game: { ...game, misses: [...game.misses, miss] } });
}

/** Remembers how the accepted word at `index` was typed, if that is worth showing. */
function addTyped(index: number, typed: string, answer: string) {
  const game = snapshot.game;
  if (!game || !isOtherSpelling(typed, answer)) return;
  update({ game: { ...game, typed: { ...game.typed, [index]: typed } } });
}

/** The opponent tried a word. An accepted one comes just before its `wordRace:move`. */
function onAttempt(attempt: WordRaceAttempt) {
  const game = snapshot.game;
  if (game?.gameId !== attempt.gameId || attempt.by === game.you) return;
  if (attempt.accepted) addTyped(game.moves.length, attempt.word, attempt.answer);
  else addMiss(attempt.by, attempt.word, attempt.code, game.moves.length);
}

/** Shows the partner's invite (server times) until it closes or expires. */
function showIncoming(invite: WordRacePendingInvite) {
  const expiresAt = clock.toLocal(invite.expiresAt);
  update({ incoming: { inviteId: invite.inviteId, expiresAt }, startError: null });
  // `wordRace:inviteClosed` normally ends it; this covers a missed event.
  timerAt('incoming', expiresAt, () => {
    if (snapshot.incoming?.inviteId === invite.inviteId) update({ incoming: null });
  });
}

/** Tracks this player's invite (server times) until the partner answers or it expires. */
function showOutgoing(invite: WordRacePendingInvite) {
  const expiresAt = clock.toLocal(invite.expiresAt);
  clearTimer('start');
  update({ outgoing: { inviteId: invite.inviteId, expiresAt }, outgoingOutcome: null, startError: null });
  // Fallback in case `wordRace:inviteClosed` is missed (socket dropped meanwhile).
  timerAt('outgoing', expiresAt + 2_000, () => onOutgoingClosed('expired', invite.inviteId));
}

function onInvited(invite: WordRaceInvitedPayload) {
  if (invite.serverNow) clock.sync(invite.serverNow);
  showIncoming(invite);
}

function onOutgoingClosed(outcome: 'declined' | 'expired' | null, inviteId: string) {
  if (snapshot.outgoing?.inviteId !== inviteId) return;
  clearTimer('outgoing');
  update({ outgoing: null, outgoingOutcome: outcome });
}

const CLOSE_OUTCOMES: Record<WordRaceInviteCloseReason, 'declined' | 'expired' | null> = {
  DECLINED: 'declined',
  EXPIRED: 'expired',
  CANCELLED: null,
  ACCEPTED: null,
};

/** `wordRace:inviteClosed` reaches both sides of an invite. */
function onInviteClosed({ inviteId, reason }: { inviteId: string; reason: WordRaceInviteCloseReason }) {
  if (snapshot.incoming?.inviteId === inviteId) {
    clearTimer('incoming');
    update({ incoming: null });
  }
  if (reason === 'ACCEPTED' && snapshot.outgoing?.inviteId === inviteId) {
    // `wordRace:start` follows. If the server cannot start the game, only the partner (who
    // accepted) gets the error; this side just never hears of a game.
    timerAt('start', Date.now() + START_TIMEOUT_MS, () => update({ startError: START_FAILED_CODE }));
  }
  onOutgoingClosed(CLOSE_OUTCOMES[reason] ?? null, inviteId);
}

function setQueued(expiresAt: number | null) {
  clearTimer('queue');
  clearTimer('start');
  update({
    queued: true,
    queueExpiresAt: expiresAt,
    queueOutcome: null,
    startError: null,
    result: null,
    lostTrack: false,
  });
  // `wordRace:queueTimeout` normally ends it; this covers a missed event.
  if (expiresAt) timerAt('queue', expiresAt + 2_000, () => leftQueue('timeout'));
}

function leftQueue(outcome: WordRaceSnapshot['queueOutcome']) {
  clearTimer('queue');
  if (snapshot.queued) update({ queued: false, queueExpiresAt: null, queueOutcome: outcome });
}

/** The lobby part of the `wordRace:state` ack (fields are missing on servers before #19). */
function restoreLobby(ack: WordRaceStateAck) {
  if (ack.serverNow) clock.sync(ack.serverNow);
  if (ack.incomingInvite !== undefined) {
    if (ack.incomingInvite) showIncoming(ack.incomingInvite);
    else if (snapshot.incoming) {
      clearTimer('incoming');
      update({ incoming: null });
    }
  }
  if (ack.outgoingInvite !== undefined) {
    if (ack.outgoingInvite) {
      if (snapshot.outgoing?.inviteId !== ack.outgoingInvite.inviteId) showOutgoing(ack.outgoingInvite);
    } else if (snapshot.outgoing) {
      // Closed while this device was away; the answer is unknown.
      onOutgoingClosed(null, snapshot.outgoing.inviteId);
    }
  }
  if (ack.queued) setQueued(ack.queueExpiresAt ? clock.toLocal(ack.queueExpiresAt) : null);
  else leftQueue('dropped');
}

function onPartnerDisconnected({ reconnectGraceSec }: { reconnectGraceSec: number }) {
  const until = Date.now() + reconnectGraceSec * 1000;
  update({ partnerAway: { until } });
  timerAt('partnerAway', until, () => update({ partnerAway: null }));
}

/** Listeners for a game start (GamesBridge opens the game page from anywhere in the app). */
const startListeners = new Set<() => void>();
export function onWordRaceStart(listener: () => void): () => void {
  startListeners.add(listener);
  return () => startListeners.delete(listener);
}

registerGameModule({
  attach(socket: Socket) {
    socket.on('wordRace:start', onStart);
    socket.on('wordRace:state', (state: WordRaceStatePayload) => onState(state));
    socket.on('wordRace:move', (state: WordRaceStatePayload) => onState(state));
    socket.on('wordRace:attempt', onAttempt);
    // A dropped connection keeps the queue while another tab is open; the `wordRace:state`
    // ack after the reconnect says whether the player is still queued.
    socket.on('wordRace:queueTimeout', () => leftQueue('timeout'));
    socket.on('wordRace:end', onEnd);
    socket.on('wordRace:invited', onInvited);
    socket.on('wordRace:declined', ({ inviteId }: { inviteId: string }) =>
      onOutgoingClosed('declined', inviteId)
    );
    socket.on('wordRace:inviteExpired', ({ inviteId }: { inviteId: string }) =>
      onOutgoingClosed('expired', inviteId)
    );
    socket.on('wordRace:inviteClosed', onInviteClosed);
    socket.on('wordRace:opponentDisconnected', onPartnerDisconnected);
    socket.on('wordRace:opponentReconnected', () => {
      clearTimer('partnerAway');
      update({ partnerAway: null });
    });
  },
  onConnect(socket: Socket) {
    // After a (re)connect: the server sends `wordRace:state` by itself when a game is running;
    // ask too, to notice a game that ended while this device was away and to get back the
    // queue and pending invites (e.g. after a reload).
    emitWithAck<WordRaceStateAck>(socket, 'wordRace:state')
      .then((ack) => {
        if (ack.state) {
          onState(ack.state);
          return;
        }
        if (snapshot.game) update({ game: null, partnerAway: null, lostTrack: true });
        if (ack.queued === undefined) {
          // Older server: it drops the queue on every disconnect.
          leftQueue('dropped');
          return;
        }
        restoreLobby(ack);
      })
      .catch(() => {
        // The server's own `wordRace:state` event (if any) still arrives.
      });
  },
  reset() {
    timers.forEach((timer) => clearTimeout(timer));
    timers.clear();
    snapshot = EMPTY;
    changes.notify();
  },
});

/**
 * Result of an action: nothing on success, the error code otherwise (with the wait the server
 * asks for when the code is RATE_LIMITED).
 */
export type ActionResult = { ok: true } | { ok: false; code: string; retryAfterSec?: number };

async function run(fn: (socket: Socket) => Promise<void>): Promise<ActionResult> {
  const socket = getGamesSocket();
  if (!socket) return { ok: false, code: NOT_CONNECTED_CODE };
  try {
    await fn(socket);
    return { ok: true };
  } catch (error) {
    const retryAfterSec = ackRetryAfterSec(error);
    return retryAfterSec
      ? { ok: false, code: ackErrorCode(error), retryAfterSec }
      : { ok: false, code: ackErrorCode(error) };
  }
}

/**
 * Sends an invite to the Secret Santa match. Inviting again while one is pending returns the same
 * invite; a new invite soon after the last one is refused with RATE_LIMITED (`retryAfterSec`).
 */
export const invitePartner = () =>
  run(async (socket) => {
    const invite = await emitWithAck<WordRacePendingInvite & { serverNow?: number }>(
      socket,
      'wordRace:invite'
    );
    if (invite.serverNow) clock.sync(invite.serverNow);
    showOutgoing(invite);
    update({ result: null, lostTrack: false });
  });

/**
 * Joins the stranger queue. Answers NICKNAME_REQUIRED when no nickname is set; when someone
 * is already waiting the game starts at once (`wordRace:start` follows). The server gives up
 * after a while (`wordRace:queueTimeout`).
 */
export const joinQueue = () =>
  run(async (socket) => {
    const ack = await emitWithAck<{
      queued: boolean;
      gameId?: string;
      expiresAt?: number;
      serverNow?: number;
    }>(socket, 'wordRace:queue');
    if (ack.serverNow) clock.sync(ack.serverNow);
    if (ack.queued) setQueued(ack.expiresAt ? clock.toLocal(ack.expiresAt) : null);
  });

export const leaveQueue = () =>
  run(async (socket) => {
    clearTimer('queue');
    update({ queued: false, queueExpiresAt: null, queueOutcome: null });
    await emitWithAck(socket, 'wordRace:leaveQueue');
  });

/** Withdraws this player's invite; the partner's toast closes too (`wordRace:inviteClosed`). */
export const cancelInvite = () =>
  run(async (socket) => {
    const inviteId = snapshot.outgoing?.inviteId;
    try {
      await emitWithAck(socket, 'wordRace:cancelInvite');
    } catch (error) {
      // Already closed on the server (expired or answered meanwhile): nothing left to withdraw.
      if (ackErrorCode(error) !== 'INVITE_NOT_FOUND') throw error;
    }
    if (inviteId) onOutgoingClosed(null, inviteId);
  });

/** Accepts the partner's invite. A refusal is also kept in `startError`, see there. */
export const acceptInvite = (inviteId: string) =>
  run(async (socket) => {
    await emitWithAck<{ gameId: string }>(socket, 'wordRace:accept', { inviteId });
    // `wordRace:start` follows with the game.
  }).then((result) => {
    if (!result.ok) {
      if (snapshot.incoming?.inviteId === inviteId) update({ incoming: null });
      // With a game running the ack was only late or lost: nothing to report.
      if (!snapshot.game) update({ startError: result.code });
    }
    return result;
  });

export const declineInvite = (inviteId: string) =>
  run(async (socket) => {
    clearTimer('incoming');
    update({ incoming: null });
    await emitWithAck(socket, 'wordRace:decline', { inviteId });
  });

/** Whether a refusal is about the word itself, so the word is shown as a wrong answer. */
export const isWrongWord = (code: string) => code === 'WORD_NOT_IN_TOPIC' || code === 'WORD_ALREADY_USED';

export const submitWord = async (word: string): Promise<ActionResult> => {
  const sentIn = snapshot.game;
  const result = await run(async (socket) => {
    const { word: answer } = await emitWithAck<{ word?: string }>(socket, 'wordRace:word', { word });
    // `wordRace:move` follows (or came just before) with the new state.
    if (answer && sentIn && snapshot.game?.gameId === sentIn.gameId)
      addTyped(sentIn.moves.length, word, answer);
  });
  if (!result.ok && isWrongWord(result.code) && sentIn && snapshot.game?.gameId === sentIn.gameId)
    addMiss(sentIn.you, word, result.code, sentIn.moves.length);
  return result;
};

export const forfeit = () =>
  run(async (socket) => {
    await emitWithAck(socket, 'wordRace:forfeit');
  });

export function dismissResult(): void {
  update({ result: null, lostTrack: false });
}

export function dismissStartError(): void {
  if (snapshot.startError) update({ startError: null });
}

export function subscribeWordRace(listener: () => void): () => void {
  return changes.subscribe(listener);
}

export const getWordRace = (): WordRaceSnapshot => snapshot;

export function useWordRace(): WordRaceSnapshot {
  return useSyncExternalStore(subscribeWordRace, getWordRace);
}
