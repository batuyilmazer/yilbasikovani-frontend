import { useSyncExternalStore } from 'react';
import { getNotificationPreferences, type NotificationPreferences, type PushEventType } from '../api/push';

/**
 * The signed-in user's notification preferences (GET /me/notification-preferences), shared by
 * the settings card and the app's own background notifications, so turning a type off there
 * silences both the server's pushes and the app's local notification of the same type.
 *
 * Until they are loaded, or if loading fails, every type counts as on (the backend's default).
 */

let state: { userId: string; preferences: NotificationPreferences } | null = null;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((listener) => listener());

export function setNotificationPreferences(userId: string, preferences: NotificationPreferences): void {
  state = { userId, preferences };
  notify();
}

/** Fetches the preferences and keeps them. Rejects when the request fails (the last value stays). */
export async function loadNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  const preferences = await getNotificationPreferences();
  setNotificationPreferences(userId, preferences);
  return preferences;
}

export const getNotificationPreferencesOf = (
  userId: string | null | undefined
): NotificationPreferences | null => (userId && state?.userId === userId ? state.preferences : null);

/** False only when the user turned this type off. */
export const isNotificationTypeEnabled = (type: PushEventType): boolean => state?.preferences[type] ?? true;

export function subscribeNotificationPreferences(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The user's preferences, or null until loaded; re-renders when they change. */
export function useNotificationPreferencesOf(
  userId: string | null | undefined
): NotificationPreferences | null {
  return useSyncExternalStore(subscribeNotificationPreferences, () => getNotificationPreferencesOf(userId));
}

/** Forgets the preferences (sign-out, tests). */
export function resetNotificationPreferences(): void {
  state = null;
  notify();
}
