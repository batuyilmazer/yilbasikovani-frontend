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

  it('waits in the stranger queue until the connection drops', async () => {
    const { fire } = fakeSocket({ 'wordRace:queue': { ok: true, queued: true } });
    await expect(store.joinQueue()).resolves.toEqual({ ok: true });
    expect(store.getWordRace().queued).toBe(true);
    fire('disconnect', 'transport close');
    expect(store.getWordRace()).toMatchObject({ queued: false, queueDropped: true });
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

  it('returns the server code when a word is refused', async () => {
    fakeSocket({ 'wordRace:word': { error: { code: 'WORD_ALREADY_USED', message: 'used' } } });
    await expect(store.submitWord('elma')).resolves.toEqual({ ok: false, code: 'WORD_ALREADY_USED' });
  });

  it('notices a game that ended while the device was away', async () => {
    const { fire, socket } = fakeSocket({ 'wordRace:state': { ok: true, state: null } });
    fire('wordRace:start', state());
    captured.module!.onConnect!(socket as unknown as Socket);
    await vi.waitFor(() => expect(store.getWordRace().lostTrack).toBe(true));
    expect(store.getWordRace().game).toBeNull();
  });
});
