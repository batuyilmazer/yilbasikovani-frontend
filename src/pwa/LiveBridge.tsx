import { useLiveSocket } from '../live/useLiveSocket';
import { usePhaseAnnouncements } from './bridge/usePhaseAnnouncements';
import { useServerFeatureRefresh } from './bridge/useServerFeatureRefresh';
import { useServiceWorkerBridge } from './bridge/useServiceWorkerBridge';
import { useSignedInState } from './bridge/useSignedInState';

/**
 * App-wide glue between the service worker, the status store, the session and the device.
 * Each part is its own hook; see their comments. Renders nothing.
 */
export function LiveBridge() {
  useServiceWorkerBridge();
  useServerFeatureRefresh();
  usePhaseAnnouncements();
  useSignedInState();
  useLiveSocket();
  return null;
}
