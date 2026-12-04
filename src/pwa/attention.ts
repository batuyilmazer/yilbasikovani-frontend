import { isPageVisible } from '../live/appResume';
import { isNotificationWanted, showLocalNotification, type LocalNotification } from './notifications';

/**
 * Getting the user's attention while the app is in the background: a count on the app
 * icon (Badging API, installed PWA on desktop/Android, iOS 16.4+) and, if the user turned
 * notifications on, a system notification. Both are skipped while the app is visible:
 * the page itself shows what changed.
 */

type BadgeNavigator = Navigator & {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

let unseen = 0;

function setBadge(count: number): void {
  const nav = navigator as BadgeNavigator;
  try {
    if (count > 0) void nav.setAppBadge?.(count).catch(() => {});
    else void nav.clearAppBadge?.().catch(() => {});
  } catch {
    // Badging can throw when not allowed (e.g. not installed); it is only a hint.
  }
}

/** Something new arrived: bump the icon badge and notify, unless the app is in the foreground. */
export function notifyInBackground(notification: LocalNotification): void {
  // A type the user turned off gets neither a notification nor a badge.
  if (isPageVisible() || !isNotificationWanted(notification)) return;
  unseen += 1;
  setBadge(unseen);
  void showLocalNotification(notification);
}

/** The user is looking at the app: clear the badge. */
export function clearAttention(): void {
  unseen = 0;
  setBadge(0);
}

/** Clears the badge now and whenever the app comes back to the foreground. */
export function startClearingAttentionWhenVisible(): () => void {
  const onVisibility = () => {
    if (isPageVisible()) clearAttention();
  };
  onVisibility();
  document.addEventListener('visibilitychange', onVisibility);
  return () => document.removeEventListener('visibilitychange', onVisibility);
}

/** Test helper. */
export const unseenCount = (): number => unseen;
