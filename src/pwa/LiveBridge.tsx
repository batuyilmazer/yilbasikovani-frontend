import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { PHASE_ANNOUNCEMENTS, PHASE_NOTIFICATION_TAG } from '../status/phaseConfig';
import { useAppStatus, usePhaseChange } from '../status/useAppStatus';
import { notifyInBackground, startClearingAttentionWhenVisible } from './attention';
import { syncPushSubscription } from './notifications';
import { listenToServiceWorker } from './swMessages';

/**
 * App-wide glue between the service worker, the status store and the device:
 * - service worker messages: push → refetch signals, notification click → in-app navigation;
 * - phase change noticed while in the background → icon badge and notification;
 * - icon badge cleared whenever the app is in the foreground;
 * - status refetched when read-only "last seen" mode ends;
 * - push subscription re-sent to the server after sign-in (no-op until push is enabled).
 * Renders nothing.
 */
export function LiveBridge() {
  const navigate = useNavigate();
  const { isAuthenticated, isOfflineSession, user } = useAuth();

  useEffect(() => listenToServiceWorker((url) => void navigate(url)), [navigate]);
  useEffect(() => startClearingAttentionWhenVisible(), []);

  usePhaseChange((next) => {
    if (!isAuthenticated) return;
    const announcement = PHASE_ANNOUNCEMENTS[next];
    if (announcement) notifyInBackground({ ...announcement, tag: PHASE_NOTIFICATION_TAG });
  });

  // Leaving read-only "last seen" mode: the server is reachable again, refetch the status now
  // instead of waiting for the next poll.
  const { refresh: refreshStatus } = useAppStatus();
  const wasOfflineSession = useRef(isOfflineSession);
  useEffect(() => {
    if (wasOfflineSession.current && !isOfflineSession) void refreshStatus();
    wasOfflineSession.current = isOfflineSession;
  }, [isOfflineSession, refreshStatus]);

  const userId = user?.id;
  useEffect(() => {
    if (!isAuthenticated || isOfflineSession || !userId) return;
    syncPushSubscription().catch(() => {
      // Push stays off on this device until the next start; local notifications still work.
    });
  }, [isAuthenticated, isOfflineSession, userId]);

  return null;
}
