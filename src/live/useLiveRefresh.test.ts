import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setOnline, setVisibility } from '../test/visibility';
import { emitLiveEvent } from './liveEvents';
import { useLiveRefresh } from './useLiveRefresh';

const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  setVisibility('visible', { dispatch: false });
  setOnline(true);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useLiveRefresh', () => {
  it('polls while visible and online', async () => {
    const refresh = vi.fn();
    renderHook(() => useLiveRefresh(refresh, { intervalMs: 30_000 }));

    await vi.advanceTimersByTimeAsync(30_000);
    expect(refresh).toHaveBeenCalledTimes(1);

    setVisibility('hidden');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(refresh).toHaveBeenCalledTimes(1);

    setVisibility('visible', { dispatch: false });
    setOnline(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('refreshes on resume, throttled', async () => {
    const refresh = vi.fn();
    renderHook(() => useLiveRefresh(refresh, { minGapMs: 5_000 }));

    window.dispatchEvent(new Event('focus'));
    await flush();
    expect(refresh).not.toHaveBeenCalled(); // mounted just now

    await vi.advanceTimersByTimeAsync(6_000);
    window.dispatchEvent(new Event('focus'));
    setVisibility('visible');
    await flush();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('refreshes on its live events only', async () => {
    const refresh = vi.fn();
    renderHook(() => useLiveRefresh(refresh, { events: ['questions'] }));

    emitLiveEvent('chat');
    await flush();
    expect(refresh).not.toHaveBeenCalled();

    emitLiveEvent('questions');
    await flush();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('does not overlap runs', async () => {
    let finish!: () => void;
    const refresh = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    renderHook(() => useLiveRefresh(refresh, { events: ['questions'] }));

    emitLiveEvent('questions');
    await flush();
    emitLiveEvent('questions');
    await flush();
    expect(refresh).toHaveBeenCalledTimes(1);

    finish();
    await flush();
    emitLiveEvent('questions');
    await flush();
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('does nothing while disabled', async () => {
    const refresh = vi.fn();
    renderHook(() => useLiveRefresh(refresh, { intervalMs: 1_000, events: ['chat'], enabled: false }));

    emitLiveEvent('chat');
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(5_000);

    expect(refresh).not.toHaveBeenCalled();
  });
});
