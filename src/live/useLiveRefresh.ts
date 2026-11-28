import { useEffect, useEffectEvent } from 'react';
import { isPageVisible, onAppResume } from './appResume';
import { onLiveEvent, type LiveEventType } from './liveEvents';

export interface LiveRefreshOptions {
  /** Poll while the page is visible and the device online. Omit to refresh on events only. */
  intervalMs?: number;
  /** Resume events closer than this to the last refresh are ignored. */
  minGapMs?: number;
  /** Live events (push/socket signals) that should trigger a refresh. */
  events?: readonly LiveEventType[];
  /** Turn the hook off, e.g. while the feature is closed or in read-only mode. */
  enabled?: boolean;
}

export const LIVE_REFRESH_MIN_GAP_MS = 5_000;

/**
 * Keeps page data fresh without a socket: calls `refresh` on an interval while the page is
 * visible, when the app resumes (visible/focus/online/bfcache), and on the given live events.
 * Overlapping calls are skipped. `refresh` should update the page quietly (no full-page
 * loader) and keep the old data if it fails.
 */
export function useLiveRefresh(
  refresh: () => unknown,
  { intervalMs, minGapMs = LIVE_REFRESH_MIN_GAP_MS, events = [], enabled = true }: LiveRefreshOptions = {}
): void {
  const run = useEffectEvent(refresh);
  const eventKey = events.join(',');

  useEffect(() => {
    if (!enabled) return;
    let running = false;
    let lastRunAt = Date.now();

    const trigger = (force: boolean) => {
      if (running) return;
      if (!force && Date.now() - lastRunAt < minGapMs) return;
      running = true;
      lastRunAt = Date.now();
      void Promise.resolve()
        .then(() => run())
        .catch(() => {
          // refresh handles its own errors; a rejection must not break the next tick.
        })
        .finally(() => {
          running = false;
        });
    };

    const stopResume = onAppResume((reason) => trigger(reason === 'online'));
    const stopEvents = eventKey
      .split(',')
      .filter(Boolean)
      .map((type) => onLiveEvent(type as LiveEventType, () => trigger(true)));
    const timer =
      intervalMs === undefined
        ? undefined
        : window.setInterval(() => {
            if (isPageVisible() && navigator.onLine) trigger(true);
          }, intervalMs);

    return () => {
      stopResume();
      stopEvents.forEach((stop) => stop());
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [enabled, intervalMs, minGapMs, eventKey]);
}
