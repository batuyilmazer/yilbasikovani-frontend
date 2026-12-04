import { useSyncExternalStore } from 'react';
import type { Socket } from 'socket.io-client';
import { ackErrorCode, emitWithAck } from '../../api/socket';
import { createServerClock } from '../../utils/serverClock';
import { getGamesSocket, registerGameModule } from '../gamesSocket';
import type { BarMotion } from './bar';
import type {
  Slot,
  WordRaceEndPayload,
  WordRaceInvitedPayload,
  WordRaceMode,
  WordRaceMove,
  WordRaceOpponent,
  WordRaceStartPayload,
  WordRaceStatePayload,
} from './types';

/**
 * Client state of the word race, fed by `wordRace:*` events on the shared `/games` socket.
 * Two ways in: an invite to the Secret Santa match (invite → accept) or the stranger queue
 * (`wordRace:queue`, nickname required). Times in this store are on this device's clock.
 */

export interface WordRaceGame {
  gameId: string;
  mode: WordRaceMode;
  /** Sent only in `wordRace:start`; kept across later state updates of the same game. */
  opponent: WordRaceOpponent;
  topic: string;
  you: Slot;
  motion: BarMotion;
  /** Local time at which the bar reaches the edge of the player whose turn it is. */
  deadline: number;
  moves: WordRaceMove[];
}

export interface WordRaceSnapshot {
  /** An invite from the partner waiting for an answer. */
  incoming: { inviteId: string; expiresAt: number } | null;
  /** This player's invite waiting for the partner. */
  outgoing: { inviteId: string; expiresAt: number } | null;
  /** What happened to the last outgoing invite, until the next one. */
  outgoingOutcome: 'declined' | 'expired' | null;
  /** Waiting in the stranger queue. */
  queued: boolean;
  /** The connection dropped while queued; the server takes the player out of the queue then. */
  queueDropped: boolean;
  game: WordRaceGame | null;
  /** The partner dropped; they lose if they are not back by `until` (local time). */
  partnerAway: { until: number } | null;
  /** The last finished game, shown until the next one starts or the player dismisses it. */
  result: (WordRaceEndPayload & { you: Slot; topic: string; opponent: WordRaceOpponent }) | null;
  /** The game ended while this device was offline, so the result was missed. */
  lostTrack: boolean;
}

const EMPTY: WordRaceSnapshot = {
  incoming: null,
  outgoing: null,
  outgoingOutcome: null,
  queued: false,
  queueDropped: false,
  game: null,
  partnerAway: null,
  result: null,
  lostTrack: false,
};

let snapshot: WordRaceSnapshot = EMPTY;
const listeners = new Set<() => void>();
const clock = createServerClock();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function update(patch: Partial<WordRaceSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((listener) => listener());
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
  return {
    gameId: state.gameId,
    mode: state.mode,
    opponent,
    topic: state.topic.name,
    you: state.you,
    // `pos` is the position at `serverNow`, which is when this event was received.
    motion: { pos: state.pos, speed: state.speed, turn: state.turn, anchor: receivedAt },
    deadline: clock.toLocal(state.deadline),
    moves: state.moves,
  };
}

function onState(state: WordRaceStatePayload, opponent?: WordRaceOpponent) {
  const known = snapshot.game?.gameId === state.gameId ? snapshot.game.opponent : undefined;
  const game = toGame(state, Date.now(), opponent ?? known);
  clearTimer('outgoing');
  clearTimer('incoming');
  update({
    game,
    incoming: null,
    outgoing: null,
    outgoingOutcome: null,
    queued: false,
    queueDropped: false,
    lostTrack: false,
    result: snapshot.result?.gameId === game.gameId ? snapshot.result : null,
  });
}

function onStart(state: WordRaceStartPayload) {
  onState(state, state.opponent);
  update({ partnerAway: null, result: null });
  startListeners.forEach((listener) => listener());
}

function onEnd(end: WordRaceEndPayload) {
  const game = snapshot.game;
  clearTimer('partnerAway');
  update({
    game: null,
    partnerAway: null,
    result: {
      ...end,
      you: game?.you ?? 0,
      topic: game?.topic ?? '',
      opponent: game?.opponent ?? { partner: true },
    },
  });
}

function onInvited(invite: WordRaceInvitedPayload) {
  // The event carries no `serverNow`; the offset from the last game event (or none) is used.
  const expiresAt = clock.toLocal(invite.expiresAt);
  update({ incoming: { inviteId: invite.inviteId, expiresAt } });
  // The backend tells only the sender that an invite expired.
  timerAt('incoming', expiresAt, () => {
    if (snapshot.incoming?.inviteId === invite.inviteId) update({ incoming: null });
  });
}

function onOutgoingClosed(outcome: 'declined' | 'expired', inviteId: string) {
  if (snapshot.outgoing?.inviteId !== inviteId) return;
  clearTimer('outgoing');
  update({ outgoing: null, outgoingOutcome: outcome });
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
    socket.on('disconnect', () => {
      if (snapshot.queued) update({ queued: false, queueDropped: true });
    });
    socket.on('wordRace:end', onEnd);
    socket.on('wordRace:invited', onInvited);
    socket.on('wordRace:declined', ({ inviteId }: { inviteId: string }) =>
      onOutgoingClosed('declined', inviteId)
    );
    socket.on('wordRace:inviteExpired', ({ inviteId }: { inviteId: string }) =>
      onOutgoingClosed('expired', inviteId)
    );
    socket.on('wordRace:opponentDisconnected', onPartnerDisconnected);
    socket.on('wordRace:opponentReconnected', () => {
      clearTimer('partnerAway');
      update({ partnerAway: null });
    });
  },
  onConnect(socket: Socket) {
    // After a reconnect: the server sends `wordRace:state` by itself when a game is running;
    // ask too, to notice a game that ended while this device was away.
    emitWithAck<{ state: WordRaceStatePayload | null }>(socket, 'wordRace:state')
      .then(({ state }) => {
        if (state) onState(state);
        else if (snapshot.game) update({ game: null, partnerAway: null, lostTrack: true });
      })
      .catch(() => {
        // The server's own `wordRace:state` event (if any) still arrives.
      });
  },
  reset() {
    timers.forEach((timer) => clearTimeout(timer));
    timers.clear();
    snapshot = EMPTY;
    listeners.forEach((listener) => listener());
  },
});

/** Result of an action: nothing on success, the error code otherwise. */
export type ActionResult = { ok: true } | { ok: false; code: string };

async function run(fn: (socket: Socket) => Promise<void>): Promise<ActionResult> {
  const socket = getGamesSocket();
  if (!socket) return { ok: false, code: 'ACK_TIMEOUT' };
  try {
    await fn(socket);
    return { ok: true };
  } catch (error) {
    return { ok: false, code: ackErrorCode(error) };
  }
}

/** Sends an invite to the Secret Santa match. Inviting again while one is pending returns the same invite. */
export const invitePartner = () =>
  run(async (socket) => {
    const { inviteId, expiresAt } = await emitWithAck<{ inviteId: string; expiresAt: number }>(
      socket,
      'wordRace:invite'
    );
    const local = clock.toLocal(expiresAt);
    update({
      outgoing: { inviteId, expiresAt: local },
      outgoingOutcome: null,
      result: null,
      lostTrack: false,
    });
    // Fallback in case `wordRace:inviteExpired` is missed (socket dropped meanwhile).
    timerAt('outgoing', local + 2_000, () => onOutgoingClosed('expired', inviteId));
  });

/**
 * Joins the stranger queue. Answers NICKNAME_REQUIRED when no nickname is set; when someone
 * is already waiting the game starts at once (`wordRace:start` follows).
 */
export const joinQueue = () =>
  run(async (socket) => {
    const { queued } = await emitWithAck<{ queued: boolean; gameId?: string }>(socket, 'wordRace:queue');
    if (queued) update({ queued: true, queueDropped: false, result: null, lostTrack: false });
  });

export const leaveQueue = () =>
  run(async (socket) => {
    update({ queued: false });
    await emitWithAck(socket, 'wordRace:leaveQueue');
  });

/**
 * Stops waiting for the partner. The backend cannot withdraw an invite yet, so it stays valid
 * on the partner's side until it expires.
 */
export function forgetOutgoingInvite(): void {
  clearTimer('outgoing');
  update({ outgoing: null, outgoingOutcome: null });
}

export const acceptInvite = (inviteId: string) =>
  run(async (socket) => {
    await emitWithAck<{ gameId: string }>(socket, 'wordRace:accept', { inviteId });
    // `wordRace:start` follows with the game.
  }).then((result) => {
    if (!result.ok && snapshot.incoming?.inviteId === inviteId) update({ incoming: null });
    return result;
  });

export const declineInvite = (inviteId: string) =>
  run(async (socket) => {
    clearTimer('incoming');
    update({ incoming: null });
    await emitWithAck(socket, 'wordRace:decline', { inviteId });
  });

export const submitWord = (word: string) =>
  run(async (socket) => {
    await emitWithAck<{ word: string }>(socket, 'wordRace:word', { word });
    // `wordRace:move` follows with the new state.
  });

export const forfeit = () =>
  run(async (socket) => {
    await emitWithAck(socket, 'wordRace:forfeit');
  });

export function dismissResult(): void {
  update({ result: null, lostTrack: false });
}

export function subscribeWordRace(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getWordRace = (): WordRaceSnapshot => snapshot;

export function useWordRace(): WordRaceSnapshot {
  return useSyncExternalStore(subscribeWordRace, getWordRace);
}
