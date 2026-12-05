import { useEffect } from 'react';
import { useAuth } from '../contexts/useAuth';
import { useServerFeature } from '../status/serverFeatures';

/** The `/live` socket (backend #16), open while signed in and the `live` feature is available. */
export function useLiveSocket() {
  const { isAuthenticated, isOfflineSession, user } = useAuth();
  const userId = user?.id;
  const liveAvailable = useServerFeature('live')?.available === true;

  useEffect(() => {
    if (!isAuthenticated || isOfflineSession || !userId || !liveAvailable) return;
    // Loaded on demand: socket.io-client is not needed on the landing page.
    let stop: (() => void) | null = null;
    let cancelled = false;
    import('./liveSocket')
      .then(({ connectLiveSocket }) => {
        if (!cancelled) stop = connectLiveSocket();
      })
      .catch(() => {
        // No access token yet, or the chunk failed to load: the pages keep polling.
      });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [isAuthenticated, isOfflineSession, userId, liveAvailable]);
}
