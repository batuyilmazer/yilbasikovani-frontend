import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Socket } from 'socket.io-client';
import { renderHook, act } from '@testing-library/react';
import { onLiveEvent, LIVE_EVENT_TYPES, type LiveEventType } from './liveEvents';
import { useLiveConnected } from './liveConnection';
import { attachLiveSocket } from './liveSocket';

/** Just enough of a socket.io client to fire handlers by hand. */
function fakeSocket() {
  const handlers = new Map<string, (...args: unknown[]) => void>();
  let any: ((event: string, ...args: unknown[]) => void) | null = null;
  const socket = {
    on: vi.fn((event: string, handler: (...args: unknown[]) => void) => handlers.set(event, handler)),
    onAny: vi.fn((handler: (event: string, ...args: unknown[]) => void) => (any = handler)),
    offAny: vi.fn(),
    removeAllListeners: vi.fn(),
    disconnect: vi.fn(),
  };
  return {
    socket: socket as unknown as Socket,
    raw: socket,
    fire: (event: string, ...args: unknown[]) => handlers.get(event)?.(...args),
    server: (event: string, payload: unknown) => any?.(event, payload),
  };
}

function recordSignals() {
  const got: LiveEventType[] = [];
  const stops = LIVE_EVENT_TYPES.map((type) => onLiveEvent(type, () => got.push(type)));
  return { got, stop: () => stops.forEach((stop) => stop()) };
}

let detach: (() => void) | null = null;
afterEach(() => {
  detach?.();
  detach = null;
});

describe('attachLiveSocket', () => {
  it('turns server events into refetch signals', () => {
    const { socket, fire, server } = fakeSocket();
    detach = attachLiveSocket(socket);
    fire('connect');
    const signals = recordSignals();

    server('statusChanged', { currentState: 'OVER' });
    server('discoveryAnswered', { questionId: 'q1' });
    server('questionsChanged', {});
    server('newMessage', { matchId: 'm1' });
    server('unreadCount', { count: 2 });
    server('announcementPublished', { id: 'a1' });
    server('drawGuess', { id: 'd1' });
    server('gameInvite', { game: 'wordRace', inviteId: 'i1', expiresAt: 0 });

    expect(signals.got).toEqual([
      'status',
      'questions',
      'questions',
      'chat',
      'unread',
      'announcements',
      'drawGuess',
    ]);
    signals.stop();
  });

  it('fires every signal after a reconnect, but not on the first connect', () => {
    const { socket, fire } = fakeSocket();
    detach = attachLiveSocket(socket);
    const signals = recordSignals();

    fire('connect');
    expect(signals.got).toEqual([]);

    fire('disconnect', 'transport close');
    fire('connect');
    expect(signals.got).toEqual([...LIVE_EVENT_TYPES]);
    signals.stop();
  });

  it("drops the old partner's offline data on matchChanged, but not after a reconnect", () => {
    const del = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('caches', { delete: del });
    const { socket, fire, server } = fakeSocket();
    detach = attachLiveSocket(socket);
    fire('connect');
    fire('connect');
    expect(del).not.toHaveBeenCalled();

    const signals = recordSignals();
    server('matchChanged', {});
    expect(signals.got).toEqual(['match']);
    expect(del).toHaveBeenCalledOnce();
    signals.stop();
    vi.unstubAllGlobals();
  });

  it('reports the connection state and closes the socket on detach', () => {
    const { socket, raw, fire } = fakeSocket();
    const settle = vi.fn();
    detach = attachLiveSocket(socket, settle);
    const { result } = renderHook(() => useLiveConnected());
    expect(result.current).toBe(false);

    act(() => fire('connect'));
    expect(result.current).toBe(true);
    expect(settle).toHaveBeenCalledOnce();

    act(() => fire('connect_error', { data: { code: 'FEATURE_DISABLED' } }));
    expect(result.current).toBe(false);

    act(() => fire('connect'));
    act(() => {
      detach?.();
      detach = null;
    });
    expect(result.current).toBe(false);
    expect(raw.disconnect).toHaveBeenCalled();
  });
});
