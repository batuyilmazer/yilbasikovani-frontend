import { getNextPhaseInfo, refreshStatus } from '../api/status';
import type { AppState, AppStatus } from '../api/types';
import { isPageVisible, onAppResume } from '../live/appResume';
import { onLiveEvent } from '../live/liveEvents';

/**
 * The single source of the app status (phase and dates) for the whole UI.
 *
 * It refetches `GET /status`:
 * - every `pollIntervalMs` while the page is visible (paused in the background);
 * - when the app resumes: tab visible again, window focus, back online, bfcache restore
 *   (throttled by `minRefreshGapMs`, except `online` which always refetches);
 * - just after the next phase's target date (`getNextPhaseInfo().targetDate`), and then with
 *   short backoff steps until the backend reports the new phase, because the backend may
 *   switch a little after the date (e.g. while the matching job runs);
 * - on a `status` live event (a push message or, later, a socket event).
 *
 * Plain TypeScript, no React: StatusProvider exposes it through useSyncExternalStore.
 */

export interface StatusSnapshot {
  /** Last status received; kept when a later refetch fails. */
  status: AppStatus | null;
  /** True until the first fetch settles (success or failure). */
  loading: boolean;
  /** Error of the last fetch, null after a success. */
  error: unknown;
  /** When the last successful fetch finished (ms since epoch). */
  lastFetchedAt: number | null;
}

export interface StatusStoreOptions {
  fetchStatus?: () => Promise<AppStatus>;
  /** Regular refetch while visible. */
  pollIntervalMs?: number;
  /** Resume events closer together than this to the last fetch are ignored. */
  minRefreshGapMs?: number;
  /** How long after a phase's target date the first check runs. */
  boundaryDelayMs?: number;
  /** Delays between checks after a target date passed without a phase change; the last repeats. */
  boundaryRetryDelaysMs?: readonly number[];
  /** Stop the fast checks this long after the target date and fall back to polling. */
  boundaryChaseMaxMs?: number;
  now?: () => number;
}

export type PhaseChangeListener = (next: AppState, previous: AppState) => void;

export interface StatusStore {
  getSnapshot: () => StatusSnapshot;
  subscribe: (listener: () => void) => () => void;
  /** Refetch now. Without `force`, skipped if the last fetch is younger than `minRefreshGapMs`. */
  refresh: (options?: { force?: boolean }) => Promise<void>;
  /** Called once per observed phase change (not for the first status). */
  onPhaseChange: (listener: PhaseChangeListener) => () => void;
  /** Starts timers and window listeners and fetches once. Returns `stop`. */
  start: () => () => void;
}

export const STATUS_POLL_INTERVAL_MS = 2 * 60_000;
export const STATUS_MIN_REFRESH_GAP_MS = 10_000;
export const STATUS_BOUNDARY_DELAY_MS = 1_500;
export const STATUS_BOUNDARY_RETRY_DELAYS_MS = [5_000, 10_000, 20_000, 30_000, 60_000] as const;
export const STATUS_BOUNDARY_CHASE_MAX_MS = 20 * 60_000;
// setTimeout overflows above 2^31-1 ms (~24.8 days); far targets are re-planned instead.
const MAX_TIMEOUT_MS = 6 * 60 * 60_000;

const sameStatus = (a: AppStatus | null, b: AppStatus): boolean =>
  !!a &&
  a.currentState === b.currentState &&
  a.registrationDeadline === b.registrationDeadline &&
  a.matchingDate === b.matchingDate &&
  a.revealDate === b.revealDate &&
  (a.eventEndDate ?? null) === (b.eventEndDate ?? null) &&
  a.verifiedUserCount === b.verifiedUserCount;

export function createStatusStore(options: StatusStoreOptions = {}): StatusStore {
  const {
    fetchStatus = refreshStatus,
    pollIntervalMs = STATUS_POLL_INTERVAL_MS,
    minRefreshGapMs = STATUS_MIN_REFRESH_GAP_MS,
    boundaryDelayMs = STATUS_BOUNDARY_DELAY_MS,
    boundaryRetryDelaysMs = STATUS_BOUNDARY_RETRY_DELAYS_MS,
    boundaryChaseMaxMs = STATUS_BOUNDARY_CHASE_MAX_MS,
    now = Date.now,
  } = options;

  let snapshot: StatusSnapshot = { status: null, loading: true, error: null, lastFetchedAt: null };
  const listeners = new Set<() => void>();
  const phaseListeners = new Set<PhaseChangeListener>();
  let inFlight: Promise<void> | null = null;
  let lastAttemptAt = -Infinity;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let started = false;
  // Fast checks after a passed target date: which target, and how many checks so far.
  let chase: { target: number; attempt: number } | null = null;

  const setSnapshot = (next: StatusSnapshot) => {
    snapshot = next;
    listeners.forEach((listener) => listener());
  };

  /** Delay until the next check driven by the phase calendar, or null if there is none. */
  const boundaryDelay = (status: AppStatus): number | null => {
    const target = getNextPhaseInfo(status).targetDate?.getTime();
    if (target === undefined || Number.isNaN(target)) {
      chase = null;
      return null;
    }
    const untilTarget = target - now();
    if (untilTarget > 0) {
      chase = null;
      return untilTarget + boundaryDelayMs;
    }
    // The date passed but the backend still reports the old phase: check again soon.
    if (-untilTarget > boundaryChaseMaxMs) return null;
    if (chase?.target !== target) chase = { target, attempt: 0 };
    const delay = boundaryRetryDelaysMs[Math.min(chase.attempt, boundaryRetryDelaysMs.length - 1)];
    chase.attempt += 1;
    return delay;
  };

  const schedule = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (!started) return;

    const delays: number[] = [];
    // Polling only matters while someone looks; resume events catch up afterwards.
    if (isPageVisible()) delays.push(pollIntervalMs);
    // The phase boundary is checked even in the background, so a phase change can still
    // be noticed (and notified) while the app is hidden.
    if (snapshot.status) {
      const delay = boundaryDelay(snapshot.status);
      if (delay !== null) delays.push(delay);
    }
    if (delays.length === 0) return;

    timer = setTimeout(
      () => {
        timer = null;
        // Offline the request could only hit the service worker cache; the 'online'
        // resume event refetches as soon as the connection is back.
        if (!navigator.onLine) {
          schedule();
          return;
        }
        void refresh({ force: true });
      },
      Math.min(...delays, MAX_TIMEOUT_MS)
    );
  };

  const runFetch = async () => {
    lastAttemptAt = now();
    const previous = snapshot.status;
    try {
      const status = await fetchStatus();
      const unchanged = sameStatus(previous, status) && !snapshot.loading && snapshot.error === null;
      if (!unchanged) {
        setSnapshot({
          status: sameStatus(previous, status) ? previous : status,
          loading: false,
          error: null,
          lastFetchedAt: now(),
        });
      } else {
        // Keep the same object so subscribers do not re-render for an identical status.
        snapshot.lastFetchedAt = now();
      }
      if (previous && previous.currentState !== status.currentState) {
        phaseListeners.forEach((listener) => listener(status.currentState, previous.currentState));
      }
    } catch (error) {
      setSnapshot({ ...snapshot, loading: false, error });
    }
  };

  const refresh: StatusStore['refresh'] = ({ force = false } = {}) => {
    if (inFlight) return inFlight;
    if (!force && now() - lastAttemptAt < minRefreshGapMs) return Promise.resolve();
    inFlight = runFetch().finally(() => {
      inFlight = null;
      schedule();
    });
    return inFlight;
  };

  const start = () => {
    started = true;
    const stopResume = onAppResume((reason) => {
      if (reason === 'visible' || reason === 'online') {
        void refresh({ force: reason === 'online' });
        // Re-plan even if the refresh was throttled: polling resumes when visible.
        if (!inFlight) schedule();
      } else {
        void refresh();
      }
    });
    // Polling stops while hidden: re-plan when the page goes to the background.
    const onHidden = () => {
      if (!isPageVisible() && !inFlight) schedule();
    };
    document.addEventListener('visibilitychange', onHidden);
    const stopLive = onLiveEvent('status', () => void refresh({ force: true }));
    void refresh({ force: true });

    return () => {
      started = false;
      stopResume();
      stopLive();
      document.removeEventListener('visibilitychange', onHidden);
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };
  };

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    refresh,
    onPhaseChange: (listener) => {
      phaseListeners.add(listener);
      return () => phaseListeners.delete(listener);
    },
    start,
  };
}
