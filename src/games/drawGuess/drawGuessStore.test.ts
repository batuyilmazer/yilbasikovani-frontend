import { afterEach, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import { vi } from 'vitest';
import type { GameModule } from '../gamesSocket';
import type { DrawGuessItem } from './types';

const captured = vi.hoisted((): { module: GameModule | null } => ({ module: null }));
vi.mock('../gamesSocket', () => ({
  registerGameModule: (module: GameModule) => {
    captured.module = module;
    return () => {};
  },
}));

const store = await import('./drawGuessStore');

function fakeSocket() {
  const handlers = new Map<string, (payload: unknown) => void>();
  const socket = { on: (event: string, handler: (payload: unknown) => void) => handlers.set(event, handler) };
  captured.module!.attach(socket as unknown as Socket);
  return { fire: (event: string, payload: unknown) => handlers.get(event)!(payload), socket };
}

const item = (patch: Partial<DrawGuessItem> = {}): DrawGuessItem => ({
  id: 'd1',
  role: 'GUESSER',
  status: 'WAITING_GUESS',
  drawing: { strokes: [] },
  answer: null,
  guess: null,
  isCorrect: null,
  createdAt: '2026-12-05T10:00:00.000Z',
  guessedAt: null,
  ...patch,
});

afterEach(() => captured.module!.reset());

describe('drawGuessStore', () => {
  it('keeps a new drawing and a revealed guess until they are seen', () => {
    const { fire } = fakeSocket();
    fire('drawGuess:new', { item: item() });
    fire('drawGuess:revealed', { item: item({ id: 'd2', role: 'ARTIST', status: 'REVEALED' }) });
    expect(store.getDrawGuess()).toMatchObject({
      version: 2,
      incoming: { id: 'd1' },
      revealed: { id: 'd2' },
    });
    store.clearDrawGuessNotices('incoming');
    expect(store.getDrawGuess()).toMatchObject({ incoming: null, revealed: { id: 'd2' } });
    store.clearDrawGuessNotices();
    expect(store.getDrawGuess().revealed).toBeNull();
  });

  it('asks open pages to refetch after a reconnect', () => {
    const { socket } = fakeSocket();
    const before = store.getDrawGuess().version;
    captured.module!.onConnect!(socket as unknown as Socket);
    expect(store.getDrawGuess().version).toBe(before + 1);
  });
});
