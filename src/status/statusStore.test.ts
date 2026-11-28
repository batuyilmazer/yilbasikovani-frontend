import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppState, AppStatus } from '../api/types';
import { emitLiveEvent } from '../live/liveEvents';
import { setOnline, setVisibility } from '../test/visibility';
import { createStatusStore, type StatusStore, type StatusStoreOptions } from './statusStore';

const NOW = new Date('2026-12-15T20:00:00.000Z').getTime();
const MATCHING = '2026-12-15T21:00:00.000Z'; // one hour after NOW
const REVEAL = '2026-12-20T21:00:00.000Z';

const statusFor = (currentState: AppState, overrides: Partial<AppStatus> = {}): AppStatus => ({
  currentState,
  registrationDeadline: '2026-12-10T21:00:00.000Z',
  matchingDate: MATCHING,
  revealDate: REVEAL,
  ...overrides,
});

/** Lets pending promise callbacks run without moving fake time. */
const flush = () => vi.advanceTimersByTimeAsync(0);

let stop: (() => void) | null = null;
function startStore(fetchStatus: () => Promise<AppStatus>, options: StatusStoreOptions = {}) {
  const store = createStatusStore({ fetchStatus, ...options });
  stop = store.start();
  return store;
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  setVisibility('visible', { dispatch: false });
  setOnline(true);
});

afterEach(() => {
  stop?.();
  stop = null;
  vi.useRealTimers();
});

describe('status store', () => {
  it('fetches on start and exposes the status', async () => {
    const fetchStatus = vi.fn().mockResolvedValue(statusFor('REGISTRATION_CLOSED'));
    const store = createStatusStore({ fetchStatus });
    expect(store.getSnapshot()).toMatchObject({ status: null, loading: true });

    stop = store.start();
    await flush();

    expect(fetchStatus).toHaveBeenCalledOnce();
    expect(store.getSnapshot()).toMatchObject({
      status: statusFor('REGISTRATION_CLOSED'),
      loading: false,
      error: null,
    });
  });

  it('polls while visible', async () => {
    const fetchStatus = vi.fn().mockResolvedValue(statusFor('DELIVERY_AND_CHAT_PHASE'));
    startStore(fetchStatus, { pollIntervalMs: 60_000 });
    await flush();

    await vi.advanceTimersByTimeAsync(60_000);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(fetchStatus).toHaveBeenCalledTimes(3);
  });

  it('stops polling in the background and refetches when visible again', async () => {
    const fetchStatus = vi.fn().mockResolvedValue(statusFor('DELIVERY_AND_CHAT_PHASE'));
    startStore(fetchStatus, { pollIntervalMs: 60_000, minRefreshGapMs: 10_000 });
    await flush();

    setVisibility('hidden');
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(fetchStatus).toHaveBeenCalledOnce();

    setVisibility('visible');
    await flush();
    expect(fetchStatus).toHaveBeenCalledTimes(2);
  });

  it('refetches just after the next phase date, even in the background', async () => {
    const fetchStatus = vi
      .fn()
      .mockResolvedValueOnce(statusFor('REGISTRATION_CLOSED'))
      .mockResolvedValue(statusFor('MATCHED_PHASE'));
    const store = startStore(fetchStatus, { boundaryDelayMs: 1_000 });
    await flush();
    setVisibility('hidden');

    await vi.advanceTimersByTimeAsync(60 * 60_000); // exactly the matching date
    expect(fetchStatus).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(1_000);
    expect(fetchStatus).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot().status?.currentState).toBe('MATCHED_PHASE');
  });

  it('keeps checking with backoff until the backend reports the new phase', async () => {
    const fetchStatus = vi.fn().mockResolvedValue(statusFor('REGISTRATION_CLOSED'));
    const store = startStore(fetchStatus, {
      pollIntervalMs: 60 * 60_000,
      boundaryDelayMs: 0,
      boundaryRetryDelaysMs: [5_000, 10_000],
    });
    await flush();

    await vi.advanceTimersByTimeAsync(60 * 60_000); // boundary check: still closed
    expect(fetchStatus).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(fetchStatus).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchStatus).toHaveBeenCalledTimes(4);

    fetchStatus.mockResolvedValue(statusFor('MATCHED_PHASE'));
    await vi.advanceTimersByTimeAsync(10_000); // last delay repeats
    expect(store.getSnapshot().status?.currentState).toBe('MATCHED_PHASE');

    // New phase: the next target is days away, so no more fast checks.
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(fetchStatus).toHaveBeenCalledTimes(5);
  });

  it('gives up the fast checks after boundaryChaseMaxMs', async () => {
    vi.setSystemTime(new Date(MATCHING).getTime() + 30 * 60_000);
    setVisibility('hidden', { dispatch: false });
    const fetchStatus = vi.fn().mockResolvedValue(statusFor('REGISTRATION_CLOSED'));
    startStore(fetchStatus, { boundaryChaseMaxMs: 20 * 60_000 });
    await flush();

    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(fetchStatus).toHaveBeenCalledOnce();
  });

  it('notifies phase listeners once per change, not for the first status', async () => {
    const fetchStatus = vi.fn().mockResolvedValue(statusFor('MATCHED_PHASE'));
    const store = createStatusStore({ fetchStatus });
    const onPhase = vi.fn();
    store.onPhaseChange(onPhase);
    stop = store.start();
    await flush();
    expect(onPhase).not.toHaveBeenCalled();

    fetchStatus.mockResolvedValue(statusFor('DELIVERY_AND_CHAT_PHASE'));
    await store.refresh({ force: true });
    await store.refresh({ force: true });

    expect(onPhase).toHaveBeenCalledOnce();
    expect(onPhase).toHaveBeenCalledWith('DELIVERY_AND_CHAT_PHASE', 'MATCHED_PHASE');
  });

  it('keeps the same snapshot when nothing changed', async () => {
    const fetchStatus = vi.fn().mockResolvedValue(statusFor('MATCHED_PHASE'));
    const store = startStore(fetchStatus);
    await flush();
    const listener = vi.fn();
    store.subscribe(listener);
    const before = store.getSnapshot();

    fetchStatus.mockResolvedValue(statusFor('MATCHED_PHASE')); // equal, new object
    await store.refresh({ force: true });

    expect(store.getSnapshot()).toBe(before);
    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps the last status when a refetch fails', async () => {
    const fetchStatus = vi.fn().mockResolvedValue(statusFor('MATCHED_PHASE'));
    const store = startStore(fetchStatus);
    await flush();

    const failure = new TypeError('offline');
    fetchStatus.mockRejectedValue(failure);
    await store.refresh({ force: true });

    expect(store.getSnapshot()).toMatchObject({ status: statusFor('MATCHED_PHASE'), error: failure });
  });

  it('throttles resume events but always refetches on online', async () => {
    const fetchStatus = vi.fn().mockResolvedValue(statusFor('MATCHED_PHASE'));
    startStore(fetchStatus, { minRefreshGapMs: 10_000 });
    await flush();

    window.dispatchEvent(new Event('focus'));
    await flush();
    expect(fetchStatus).toHaveBeenCalledOnce();

    window.dispatchEvent(new Event('online'));
    await flush();
    expect(fetchStatus).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(11_000);
    window.dispatchEvent(new Event('focus'));
    await flush();
    expect(fetchStatus).toHaveBeenCalledTimes(3);
  });

  it('refetches on a status live event', async () => {
    const fetchStatus = vi.fn().mockResolvedValue(statusFor('MATCHED_PHASE'));
    startStore(fetchStatus);
    await flush();

    emitLiveEvent('status');
    await flush();

    expect(fetchStatus).toHaveBeenCalledTimes(2);
  });

  it('shares one request between overlapping refreshes', async () => {
    let resolve!: (status: AppStatus) => void;
    const fetchStatus = vi.fn(() => new Promise<AppStatus>((r) => (resolve = r)));
    const store: StatusStore = startStore(fetchStatus);

    const second = store.refresh({ force: true });
    resolve(statusFor('MATCHED_PHASE'));
    await second;

    expect(fetchStatus).toHaveBeenCalledOnce();
  });

  it('skips timed checks while offline', async () => {
    const fetchStatus = vi.fn().mockResolvedValue(statusFor('DELIVERY_AND_CHAT_PHASE'));
    startStore(fetchStatus, { pollIntervalMs: 60_000 });
    await flush();

    setOnline(false);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(fetchStatus).toHaveBeenCalledOnce();
  });

  it('stops all timers and listeners on stop', async () => {
    const fetchStatus = vi.fn().mockResolvedValue(statusFor('MATCHED_PHASE'));
    startStore(fetchStatus, { pollIntervalMs: 60_000 });
    await flush();
    stop?.();
    stop = null;

    await vi.advanceTimersByTimeAsync(10 * 60_000);
    window.dispatchEvent(new Event('online'));
    emitLiveEvent('status');
    await flush();

    expect(fetchStatus).toHaveBeenCalledOnce();
  });
});
