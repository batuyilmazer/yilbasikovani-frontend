import { createContext, useContext, useEffect, useEffectEvent, useSyncExternalStore } from 'react';
import type { AppState, AppStatus } from '../api/types';
import { isFeatureOpen, type FeatureKey } from './phaseConfig';
import type { PhaseChangeListener, StatusStore } from './statusStore';

export const StatusContext = createContext<StatusStore | null>(null);

function useStatusStore(): StatusStore {
  const store = useContext(StatusContext);
  if (!store) throw new Error('useAppStatus must be used within a StatusProvider');
  return store;
}

export interface AppStatusValue {
  status: AppStatus | null;
  /** Shortcut for `status?.currentState`; null until the first status arrives. */
  phase: AppState | null;
  /** True until the first fetch settles. Later refetches never set it again. */
  loading: boolean;
  /** Error of the last fetch; `status` still holds the last good value. */
  error: unknown;
  /** Refetch now, e.g. after a user action that may change the phase. */
  refresh: () => Promise<void>;
}

/**
 * Current phase and dates, kept up to date by the StatusProvider (polling, resume events,
 * a timer at the next phase's date). Components re-render when the status changes.
 */
export function useAppStatus(): AppStatusValue {
  const store = useStatusStore();
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return {
    status: snapshot.status,
    phase: snapshot.status?.currentState ?? null,
    loading: snapshot.loading,
    error: snapshot.error,
    refresh: () => store.refresh({ force: true }),
  };
}

/** True while `feature` is open in the current phase (see FEATURE_PHASES). */
export function useFeatureOpen(feature: FeatureKey): boolean {
  return isFeatureOpen(feature, useAppStatus().phase);
}

/**
 * Runs `listener` when the phase changes while the component is mounted (not for the
 * first status). For refetching page data, depending on `phase` in an effect is simpler;
 * use this for one-off side effects such as a notification.
 */
export function usePhaseChange(listener: PhaseChangeListener): void {
  const store = useStatusStore();
  const onChange = useEffectEvent(listener);
  useEffect(() => store.onPhaseChange((next, previous) => onChange(next, previous)), [store]);
}
