import { useEffect } from 'react';
import { onAppResume } from '../../live/appResume';
import { refreshServerFeatures } from '../../status/serverFeatures';
import { usePhaseChange } from '../../status/useAppStatus';

/** Resume events come in bursts (focus + visible); refetch the flags at most this often. */
const FEATURES_RESUME_INTERVAL_MS = 60_000;

/** Backend feature flags (GET /features): fetched at start, on resume and on a phase change. */
export function useServerFeatureRefresh() {
  useEffect(() => {
    void refreshServerFeatures();
    let last = Date.now();
    return onAppResume(() => {
      if (Date.now() - last < FEATURES_RESUME_INTERVAL_MS) return;
      last = Date.now();
      void refreshServerFeatures();
    });
  }, []);

  // Feature availability depends on the phase.
  usePhaseChange(() => void refreshServerFeatures());
}
