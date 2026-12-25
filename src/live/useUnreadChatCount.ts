import { useEffect, useState } from 'react';
import { getUnreadChatCount } from '../api/chat';
import { useLiveConnected } from './liveConnection';
import { useLiveRefresh } from './useLiveRefresh';

const POLL_MS = 60_000;
/** With the `/live` socket the count comes as an event; polling is only a fallback. */
const LIVE_POLL_MS = 5 * 60_000;

/**
 * Unread messages from the partner (GET /chat/unread-count), for the buttons that lead to the
 * chat. Refetched on a new-message signal (push or `/live`), when the app resumes and every minute
 * while visible (every 5 minutes while the `/live` socket is connected).
 * 0 while `enabled` is false (chat closed, no match, offline) or if the request fails.
 */
export function useUnreadChatCount(enabled: boolean): number {
  const [count, setCount] = useState(0);

  const refresh = async () => {
    try {
      setCount(await getUnreadChatCount());
    } catch {
      // Only a hint: keep the last value.
    }
  };

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getUnreadChatCount()
      .then((value) => {
        if (!cancelled) setCount(value);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const live = useLiveConnected();
  useLiveRefresh(refresh, {
    enabled,
    intervalMs: live ? LIVE_POLL_MS : POLL_MS,
    events: ['chat', 'unread', 'match'],
  });

  return enabled ? count : 0;
}

/** "3 okunmamış mesaj", capped so a long backlog stays short. */
export const unreadLabel = (count: number): string => `${count > 99 ? '99+' : count} okunmamış mesaj`;
