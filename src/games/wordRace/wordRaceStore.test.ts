import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Socket } from 'socket.io-client';
import type { GameModule } from '../gamesSocket';
import type { WordRaceStatePayload } from './types';

const captured = vi.hoisted((): { module: GameModule | null; socket: unknown } => ({
  module: null,
  socket: null,
}));
vi.mock('../gamesSocket', () => ({
  registerGameModule: (module: GameModule) => {
    captured.module = module;
    return () => {};
  },
  getGamesSocket: () => captured.socket,
}));

const store = await import('./wordRaceStore');

/** A socket whose handlers can be fired by the test and whose acks answer from `replies`. */
function fakeSocket(replies: Record<string, unknown> = {}) {
  const handlers = new Map<string, (payload: unknown) => void>();
  const emitWithAck = vi.fn((event: string) => Promise.resolve(replies[event] ?? { ok: true }));
  const socket = {
    on: (event: string, handler: (payload: unknown) => void) => handlers.set(event, handler),
    timeout: () => ({ emitWithAck }),
  };
  captured.socket = socket;
  captured.module!.attach(socket as unknown as Socket);
  return { fire: (event: string, payload: unknown) => handlers.get(event)!(payload), emitWithAck, socket };
}

/** Lets pending acks resolve without moving the fake clock. */
const flush = () => vi.advanceTimersByTimeAsync(0);

const state = (patch: Partial<WordRaceStatePayload> = {}): WordRaceStatePayload => ({
  gameId: 'g1',
  mode: 'MATCH',
  topic: { id: 't', name: 'Meyveler' },
  you: 1,
  turn: 0,
  pos: 0,
  speed: 0.1,
  turnStartedAt: 50_000,
  deadline: 60_000,
  serverNow: 50_000,
  moves: [],
  ...patch,
});

beforeEach(() => {
  vi.useFakeTimers({ now: 48_000 });
});

afterEach(() => {
  captured.module!.reset();
  vi.useRealTimers();
});

describe('wordRaceStore', () => {
  it('does not guess the result of a game it never saw', () => {
    const { fire } = fakeSocket();
    fire('wordRace:end', { gameId: 'unknown', reason: 'TIMEOUT', result: 'WIN', moves: [] });
    expect(store.getWordRace().result).toBeNull();
    expect(store.getWordRace().lostTrack).toBe(true);
  });

  it('answers NOT_CONNECTED when there is no socket', async () => {
    fakeSocket();
    captured.socket = null;
    await expect(store.submitWord('elma')).resolves.toEqual({ ok: false, code: 'NOT_CONNECTED' });
  });

  it('shows an incoming invite until it expires', () => {
    const { fire } = fakeSocket();
    fire('wordRace:invited', { inviteId: 'i1', from: 'partner', expiresAt: 48_000 + 60_000 });
    expect(store.getWordRace().incoming?.inviteId).toBe('i1');
    vi.advanceTimersByTime(60_001);
    expect(store.getWordRace().incoming).toBeNull();
  });

  it('starts a game on the device clock and announces it', () => {
    const { fire } = fakeSocket();
    const started = vi.fn();
    const stop = store.onWordRaceStart(started);
    // The server clock is 2 s ahead of this device.
    fire('wordRace:start', { ...state(), opponent: { partner: true } });
    const game = store.getWordRace().game!;
    expect(game.topic).toBe('Meyveler');
    expect(game.deadline).toBe(58_000);
    expect(game.motion).toEqual({ pos: 0, speed: 0.1, turn: 0, anchor: 48_000 });
    expect(started).toHaveBeenCalledOnce();
    stop();
  });

  it('keeps a stranger opponent across later states of the same game', () => {
    const { fire } = fakeSocket();
    fire('wordRace:start', { ...state({ mode: 'RANDOM' }), opponent: { nickname: 'kar_tanesi' } });
    fire('wordRace:move', state({ mode: 'RANDOM', turn: 1, moves: [{ by: 0, word: 'Elma' }] }));
    expect(store.getWordRace().game?.opponent).toEqual({ nickname: 'kar_tanesi' });
    fire('wordRace:end', { gameId: 'g1', reason: 'FORFEIT', result: 'WIN', moves: [] });
    expect(store.getWordRace().result?.opponent).toEqual({ nickname: 'kar_tanesi' });
  });

  it('waits in the stranger queue until the server gives up', async () => {
    const { fire } = fakeSocket({
      'wordRace:queue': { ok: true, queued: true, expiresAt: 110_000, serverNow: 50_000 },
    });
    await expect(store.joinQueue()).resolves.toEqual({ ok: true });
    expect(store.getWordRace()).toMatchObject({ queued: true, queueExpiresAt: 108_000 });
    fire('wordRace:queueTimeout', {});
    expect(store.getWordRace()).toMatchObject({ queued: false, queueOutcome: 'timeout' });
  });

  it('learns after a reconnect whether the server kept the player queued', async () => {
    const replies: Record<string, unknown> = { 'wordRace:queue': { ok: true, queued: true } };
    const { socket } = fakeSocket(replies);
    await store.joinQueue();
    replies['wordRace:state'] = {
      ok: true,
      state: null,
      queued: true,
      queueExpiresAt: 70_000,
      serverNow: 50_000,
    };
    captured.module!.onConnect!(socket as unknown as Socket);
    await flush();
    expect(store.getWordRace()).toMatchObject({ queued: true, queueExpiresAt: 68_000 });
    replies['wordRace:state'] = { ok: true, state: null, queued: false, queueExpiresAt: null };
    captured.module!.onConnect!(socket as unknown as Socket);
    await vi.waitFor(() => expect(store.getWordRace().queueOutcome).toBe('dropped'));
    expect(store.getWordRace().queued).toBe(false);
  });

  it('gets pending invites back from the state ack after a reload', async () => {
    const { socket } = fakeSocket({
      'wordRace:state': {
        ok: true,
        state: null,
        queued: false,
        queueExpiresAt: null,
        incomingInvite: { inviteId: 'in1', expiresAt: 80_000 },
        outgoingInvite: null,
        serverNow: 50_000,
      },
    });
    captured.module!.onConnect!(socket as unknown as Socket);
    await flush();
    expect(store.getWordRace().incoming).toEqual({ inviteId: 'in1', expiresAt: 78_000 });
  });

  it('closes an incoming invite when the partner withdraws it', () => {
    const { fire } = fakeSocket();
    fire('wordRace:invited', { inviteId: 'i1', from: 'partner', expiresAt: 110_000, serverNow: 50_000 });
    expect(store.getWordRace().incoming?.expiresAt).toBe(108_000);
    fire('wordRace:inviteClosed', { inviteId: 'i1', reason: 'CANCELLED' });
    expect(store.getWordRace().incoming).toBeNull();
  });

  it('withdraws an outgoing invite', async () => {
    const { emitWithAck } = fakeSocket({
      'wordRace:invite': { ok: true, inviteId: 'i3', expiresAt: 108_000 },
    });
    await store.invitePartner();
    await expect(store.cancelInvite()).resolves.toEqual({ ok: true });
    expect(emitWithAck).toHaveBeenCalledWith('wordRace:cancelInvite', {});
    expect(store.getWordRace()).toMatchObject({ outgoing: null, outgoingOutcome: null });
  });

  it('passes the wait of a refused re-invite on to the page', async () => {
    fakeSocket({
      'wordRace:invite': { error: { code: 'RATE_LIMITED', message: 'wait', details: { retryAfterSec: 12 } } },
    });
    await expect(store.invitePartner()).resolves.toEqual({
      ok: false,
      code: 'RATE_LIMITED',
      retryAfterSec: 12,
    });
  });

  it('holds the bar still during the countdown before the first turn', () => {
    const { fire } = fakeSocket();
    // Server clock 2 s ahead; the game starts 3 s after the event.
    fire('wordRace:start', {
      ...state({ startsAt: 53_000, turnStartedAt: 53_000, deadline: 63_000 }),
      opponent: { nickname: 'kar_tanesi' },
    });
    const game = store.getWordRace().game!;
    expect(game.startsAt).toBe(51_000);
    expect(game.motion.anchor).toBe(51_000);
    expect(game.deadline).toBe(61_000);
  });

  it('takes the opponent from any state, e.g. after a reload', () => {
    const { fire } = fakeSocket();
    fire('wordRace:state', state({ mode: 'RANDOM', opponent: { nickname: 'GeyikBey' } }));
    expect(store.getWordRace().game?.opponent).toEqual({ nickname: 'GeyikBey' });
  });

  it('passes NICKNAME_REQUIRED on to the page', async () => {
    fakeSocket({
      'wordRace:queue': { error: { code: 'NICKNAME_REQUIRED', message: 'Choose a nickname first.' } },
    });
    await expect(store.joinQueue()).resolves.toEqual({ ok: false, code: 'NICKNAME_REQUIRED' });
    expect(store.getWordRace().queued).toBe(false);
  });

  it('leaves the queue when a game starts', async () => {
    const { fire } = fakeSocket({ 'wordRace:queue': { ok: true, queued: true } });
    await store.joinQueue();
    fire('wordRace:start', { ...state({ mode: 'RANDOM' }), opponent: { nickname: null } });
    expect(store.getWordRace().queued).toBe(false);
  });

  it('keeps the result after the game ends', () => {
    const { fire } = fakeSocket();
    fire('wordRace:start', state());
    fire('wordRace:end', {
      gameId: 'g1',
      reason: 'TIMEOUT',
      result: 'WIN',
      moves: [{ by: 0, word: 'Elma' }],
    });
    const { game, result } = store.getWordRace();
    expect(game).toBeNull();
    expect(result).toMatchObject({ result: 'WIN', you: 1, topic: 'Meyveler' });
  });

  it('tracks an outgoing invite and its decline', async () => {
    const { fire } = fakeSocket({ 'wordRace:invite': { ok: true, inviteId: 'i2', expiresAt: 108_000 } });
    await expect(store.invitePartner()).resolves.toEqual({ ok: true });
    expect(store.getWordRace().outgoing?.inviteId).toBe('i2');
    fire('wordRace:declined', { inviteId: 'i2' });
    expect(store.getWordRace()).toMatchObject({ outgoing: null, outgoingOutcome: 'declined' });
  });

  it('keeps the error of an accepted invite after the invite itself closed', async () => {
    const replies: Record<string, unknown> = {};
    const { fire } = fakeSocket(replies);
    fire('wordRace:invited', { inviteId: 'i1', from: 'partner', expiresAt: 110_000, serverNow: 50_000 });
    replies['wordRace:accept'] = { error: { code: 'NO_TOPIC_AVAILABLE', message: 'none' } };
    const answer = store.acceptInvite('i1');
    // The backend closes the invite before it looks for a topic.
    fire('wordRace:inviteClosed', { inviteId: 'i1', reason: 'ACCEPTED' });
    await expect(answer).resolves.toEqual({ ok: false, code: 'NO_TOPIC_AVAILABLE' });
    expect(store.getWordRace()).toMatchObject({ incoming: null, startError: 'NO_TOPIC_AVAILABLE' });
    // The next invite starts clean.
    fire('wordRace:invited', { inviteId: 'i2', from: 'partner', expiresAt: 110_000, serverNow: 50_000 });
    expect(store.getWordRace().startError).toBeNull();
  });

  it('tells the inviter when the partner accepted but no game came', async () => {
    const { fire } = fakeSocket({ 'wordRace:invite': { ok: true, inviteId: 'i2', expiresAt: 108_000 } });
    await store.invitePartner();
    fire('wordRace:inviteClosed', { inviteId: 'i2', reason: 'ACCEPTED' });
    expect(store.getWordRace()).toMatchObject({ outgoing: null, startError: null });
    vi.advanceTimersByTime(5_000);
    expect(store.getWordRace().startError).toBe(store.START_FAILED_CODE);
    store.dismissStartError();
    expect(store.getWordRace().startError).toBeNull();
  });

  it('reports no failed start when the game follows the accepted invite', async () => {
    const { fire } = fakeSocket({ 'wordRace:invite': { ok: true, inviteId: 'i2', expiresAt: 108_000 } });
    await store.invitePartner();
    fire('wordRace:inviteClosed', { inviteId: 'i2', reason: 'ACCEPTED' });
    fire('wordRace:start', state());
    vi.advanceTimersByTime(5_000);
    expect(store.getWordRace().startError).toBeNull();
    expect(store.getWordRace().game?.gameId).toBe('g1');
  });

  it('returns the server code when a word is refused', async () => {
    fakeSocket({ 'wordRace:word': { error: { code: 'WORD_ALREADY_USED', message: 'used' } } });
    await expect(store.submitWord('elma')).resolves.toEqual({ ok: false, code: 'WORD_ALREADY_USED' });
  });

  it('keeps refused words until the result, but not for the next game', async () => {
    const { fire } = fakeSocket({ 'wordRace:word': { error: { code: 'WORD_NOT_IN_TOPIC', message: 'no' } } });
    fire('wordRace:start', state({ turn: 1, moves: [{ by: 0, word: 'Elma' }] }));
    await store.submitWord('masa');
    const misses = [{ by: 1, word: 'masa', used: false, afterMoves: 1 }];
    expect(store.getWordRace().game?.misses).toEqual(misses);
    fire(
      'wordRace:move',
      state({
        moves: [
          { by: 0, word: 'Elma' },
          { by: 1, word: 'Armut' },
        ],
      })
    );
    expect(store.getWordRace().game?.misses).toEqual(misses);
    fire('wordRace:end', { gameId: 'g1', reason: 'TIMEOUT', result: 'WIN', moves: [] });
    expect(store.getWordRace().result?.misses).toEqual(misses);
    fire('wordRace:start', state({ gameId: 'g2' }));
    expect(store.getWordRace().game?.misses).toEqual([]);
  });

  it('tells an answer that was already said apart from a wrong one', async () => {
    const { fire } = fakeSocket({
      'wordRace:word': { error: { code: 'WORD_ALREADY_USED', message: 'used' } },
    });
    fire('wordRace:start', state({ turn: 1, moves: [{ by: 0, word: 'Elma' }] }));
    await store.submitWord('elma');
    expect(store.getWordRace().game?.misses).toEqual([{ by: 1, word: 'elma', used: true, afterMoves: 1 }]);
  });

  it("shows the opponent's attempts: refused words and how an accepted one was typed", () => {
    const { fire } = fakeSocket();
    const attempt = { gameId: 'g1', by: 0, serverNow: 50_000 };
    fire('wordRace:start', state());
    fire('wordRace:attempt', { ...attempt, word: 'masa', accepted: false, code: 'WORD_NOT_IN_TOPIC' });
    fire('wordRace:attempt', {
      ...attempt,
      gameId: 'old',
      word: 'x',
      accepted: false,
      code: 'WORD_NOT_IN_TOPIC',
    });
    fire('wordRace:attempt', { ...attempt, word: 'kapruz', accepted: true, answer: 'Karpuz' });
    fire('wordRace:move', state({ turn: 1, moves: [{ by: 0, word: 'Karpuz' }] }));
    expect(store.getWordRace().game?.misses).toEqual([{ by: 0, word: 'masa', used: false, afterMoves: 0 }]);
    expect(store.getWordRace().game?.typed).toEqual({ 0: 'kapruz' });
    fire('wordRace:end', { gameId: 'g1', reason: 'TIMEOUT', result: 'WIN', moves: [] });
    expect(store.getWordRace().result?.typed).toEqual({ 0: 'kapruz' });
  });

  it('remembers how this player typed an accepted word, also when the move came first', async () => {
    const { fire, emitWithAck } = fakeSocket();
    fire('wordRace:start', state({ turn: 1, moves: [{ by: 0, word: 'Elma' }] }));
    emitWithAck.mockImplementationOnce(() => {
      fire(
        'wordRace:move',
        state({
          moves: [
            { by: 0, word: 'Elma' },
            { by: 1, word: 'Çilek' },
          ],
        })
      );
      return Promise.resolve({ ok: true, word: 'Çilek' });
    });
    await store.submitWord('cilke');
    expect(store.getWordRace().game?.typed).toEqual({ 1: 'cilke' });
  });

  it('does not show a word as wrong when the refusal is not about the word', async () => {
    const { fire } = fakeSocket({ 'wordRace:word': { error: { code: 'RATE_LIMITED', message: 'slow' } } });
    fire('wordRace:start', state({ turn: 1 }));
    await store.submitWord('armut');
    expect(store.getWordRace().game?.misses).toEqual([]);
  });

  it('notices a game that ended while the device was away', async () => {
    const { fire, socket } = fakeSocket({ 'wordRace:state': { ok: true, state: null } });
    fire('wordRace:start', state());
    captured.module!.onConnect!(socket as unknown as Socket);
    await vi.waitFor(() => expect(store.getWordRace().lostTrack).toBe(true));
    expect(store.getWordRace().game).toBeNull();
  });
});
