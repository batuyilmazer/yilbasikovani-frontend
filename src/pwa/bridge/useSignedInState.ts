import { useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/useAuth';
import { onLiveEvent } from '../../live/liveEvents';
import { refreshMatchStatus, resetMatchStatus } from '../../status/matchStatus';
import { isFeatureOpen } from '../../status/phaseConfig';
import { useServerFeature } from '../../status/serverFeatures';
import { useAppStatus } from '../../status/useAppStatus';
import { syncPushSubscription } from '../notifications';
import { loadNotificationPreferences, resetNotificationPreferences } from '../preferencesStore';

/**
 * Per-user state kept in step with the session: match status and notification preferences
 * loaded after sign-in and forgotten on sign-out, the push subscription re-sent once the
 * `push` feature is available, and the status refetched when read-only mode ends.
 */
export function useSignedInState() {
  const { isAuthenticated, isOfflineSession, user } = useAuth();
  const userId = user?.id;
  const emailVerified = user?.emailVerified === true;
  const online = isAuthenticated && !isOfflineSession && !!userId;

  // Whether this user has a match (home page card, phase notifications). Only answerable
  // while the match profile is open; afterwards the last answer is kept.
  const { phase, refresh: refreshStatus } = useAppStatus();
  const matchPhase = isFeatureOpen('matchProfile', phase);
  useEffect(() => {
    if (!isAuthenticated || !userId || !emailVerified || !matchPhase) return;
    void refreshMatchStatus(userId);
    // Someone left without a match can get one later (re-matching of inactive people).
    return onLiveEvent('match', () => void refreshMatchStatus(userId));
  }, [isAuthenticated, userId, emailVerified, matchPhase]);

  // Preferences also silence the app's own notifications, so load them even without push.
  useEffect(() => {
    if (!online || !userId) return;
    loadNotificationPreferences(userId).catch(() => {
      // Backend without the endpoint or unreachable: every type stays on.
    });
  }, [online, userId]);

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
    if (!online || !pushAvailable) return;
    syncPushSubscription().catch(() => {
      // Push stays off on this device until the next start; local notifications still work.
    });
  }, [online, userId, pushAvailable]);
}
