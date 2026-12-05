import { useSyncExternalStore } from 'react';
import { createListeners } from '../utils/listeners';

/**
 * Which announcements the user has seen. The backend keeps no read state, so the device
 * remembers the `publishedAt` of the newest announcement shown on the announcements page.
 * Per account: a shared phone should not mark someone else's announcements as read.
 */
const keyFor = (userId: string) => `announcements:lastSeen:${userId}`;

const changes = createListeners();
const notify = changes.notify;

function read(userId: string): string | null {
  try {
    return localStorage.getItem(keyFor(userId));
  } catch {
    return null;
  }
}

/** Remembers `publishedAt` as seen, unless something newer was already seen. */
export function markAnnouncementsSeen(userId: string, publishedAt: string): void {
  const current = read(userId);
  if (current && Date.parse(current) >= Date.parse(publishedAt)) return;
  try {
    localStorage.setItem(keyFor(userId), publishedAt);
  } catch {
    // Private mode or full storage: the badge just stays.
  }
  notify();
}

function subscribe(listener: () => void): () => void {
  const unsubscribe = changes.subscribe(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key?.startsWith('announcements:lastSeen:')) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    unsubscribe();
    window.removeEventListener('storage', onStorage);
  };
}

/** The last seen `publishedAt` for this user (null: nothing seen yet); updates across tabs. */
export function useLastSeenAnnouncement(userId: string | undefined): string | null {
  return useSyncExternalStore(subscribe, () => (userId ? read(userId) : null));
}

/** True when `publishedAt` is newer than what the user has seen. */
export const isUnseen = (publishedAt: string, lastSeen: string | null): boolean =>
  !lastSeen || Date.parse(publishedAt) > Date.parse(lastSeen);
