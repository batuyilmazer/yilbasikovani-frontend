import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { refreshMatchStatus, resetMatchStatus } from '../status/matchStatus';
import { isFeatureOpen } from '../status/phaseConfig';
import { useAppStatus, usePhaseChange } from '../status/useAppStatus';
import { notifyInBackground, startClearingAttentionWhenVisible } from './attention';
import { onAppResume } from '../live/appResume';
import { refreshServerFeatures, useServerFeature } from '../status/serverFeatures';
import { syncPushSubscription } from './notifications';
import { phaseAnnouncementFor } from './phaseAnnouncement';
import { loadNotificationPreferences, resetNotificationPreferences } from './preferencesStore';
import { listenToServiceWorker } from './swMessages';

/**
 * App-wide glue between the service worker, the status store and the device:
 * - service worker messages: push → refetch signals, notification click → in-app navigation;
 * - phase change noticed while in the background → icon badge and notification, only for the
 *   users it concerns (verified / matched, see PHASE_ANNOUNCEMENT_AUDIENCE);
 * - match status and notification preferences loaded after sign-in, forgotten on sign-out;
 * - icon badge cleared whenever the app is in the foreground;
 * - status refetched when read-only "last seen" mode ends;
 * - backend feature flags (GET /features) fetched at start, on phase change and on resume;
 * - push subscription re-sent to the server after sign-in, once the `push` feature is available;
 * - the `/live` socket (backend #16) open while signed in and the `live` feature is available.
 * Renders nothing.
 */
/** Resume events come in bursts (focus + visible); refetch the flags at most this often. */
const FEATURES_RESUME_INTERVAL_MS = 60_000;

export function LiveBridge() {
  const navigate = useNavigate();
  const { isAuthenticated, isOfflineSession, user } = useAuth();

  useEffect(() => listenToServiceWorker((url) => void navigate(url)), [navigate]);
  useEffect(() => startClearingAttentionWhenVisible(), []);

  // Feature availability depends on the phase, so refetch it when the phase changes too.
  useEffect(() => {
    void refreshServerFeatures();
    let last = Date.now();
    return onAppResume(() => {
      if (Date.now() - last < FEATURES_RESUME_INTERVAL_MS) return;
      last = Date.now();
      void refreshServerFeatures();
    });
  }, []);

  usePhaseChange((next) => {
    void refreshServerFeatures();
    if (!isAuthenticated || !user) return;
    void phaseAnnouncementFor(next, user).then((announcement) => {
      if (announcement) notifyInBackground(announcement);
    });
  });

  const userId = user?.id;
  const emailVerified = user?.emailVerified === true;

  // Whether this user has a match (home page card, phase notifications). Only answerable
  // while the match profile is open; afterwards the last answer is kept.
  const { phase, refresh: refreshStatus } = useAppStatus();
  const matchPhase = isFeatureOpen('matchProfile', phase);
  useEffect(() => {
    if (!isAuthenticated || !userId || !emailVerified || !matchPhase) return;
    void refreshMatchStatus(userId);
  }, [isAuthenticated, userId, emailVerified, matchPhase]);

  // Preferences also silence the app's own notifications, so load them even without push.
  useEffect(() => {
    if (!isAuthenticated || isOfflineSession || !userId) return;
    loadNotificationPreferences(userId).catch(() => {
      // Backend without the endpoint or unreachable: every type stays on.
    });
  }, [isAuthenticated, isOfflineSession, userId]);

  // Signed out: forget the previous user's answers.
  useEffect(() => {
    if (userId) return;
    resetMatchStatus();
    resetNotificationPreferences();
  }, [userId]);

  // Leaving read-only "last seen" mode: the server is reachable again, refetch the status now
  // instead of waiting for the next poll.
  const wasOfflineSession = useRef(isOfflineSession);
  useEffect(() => {
    if (wasOfflineSession.current && !isOfflineSession) void refreshStatus();
    wasOfflineSession.current = isOfflineSession;
  }, [isOfflineSession, refreshStatus]);

  const pushAvailable = useServerFeature('push')?.available === true;
  useEffect(() => {
    if (!isAuthenticated || isOfflineSession || !userId || !pushAvailable) return;
    syncPushSubscription().catch(() => {
      // Push stays off on this device until the next start; local notifications still work.
    });
  }, [isAuthenticated, isOfflineSession, userId, pushAvailable]);

  const liveAvailable = useServerFeature('live')?.available === true;
  useEffect(() => {
    if (!isAuthenticated || isOfflineSession || !userId || !liveAvailable) return;
    // Loaded on demand: socket.io-client is not needed on the landing page.
    let stop: (() => void) | null = null;
    let cancelled = false;
    import('../live/liveSocket')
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

  return null;
}
