import { apiFetch } from './apiFetch';

/**
 * Web Push endpoints and notification preferences. They work only while the backend's
 * `push` feature is available (GET /features, see src/features/features.ts).
 */

/** Notification types the backend sends; each one is also a preference the user can turn off. */
export const PUSH_TYPES = [
  'announcements',
  'matchReady',
  'chatOpened',
  'newMessage',
  'gameInvites',
  'discoveryActivity',
  'eventUpdates',
] as const;
export type PushEventType = (typeof PUSH_TYPES)[number];

/**
 * Tags the backend puts on its automatic pushes. The app's own background notifications use
 * the same tags, so a push and a local notification about the same thing replace each other.
 */
export const PUSH_TAGS = {
  matchReady: 'match-ready',
  chatOpened: 'chat-opened',
  newMessage: 'new-message',
  discoveryActivity: 'discovery',
} as const;

/** What a push message carries. The service worker (public/push-sw.js) reads the same shape. */
export interface PushPayload {
  type: PushEventType;
  title: string;
  body: string;
  /** In-app path to open on click, e.g. "/chat". */
  url?: string;
  /** Notifications with the same tag replace each other (e.g. "new-message"). */
  tag?: string;
  /** Number to show on the app icon (unread chat messages, with `newMessage`); without it the icon gets a dot. */
  badgeCount?: number;
}

/** Body of `POST /push/subscriptions`: the browser's PushSubscription.toJSON(). */
export interface PushSubscriptionRequest {
  endpoint: string;
  expirationTime: number | null;
  keys: { p256dh: string; auth: string };
}

/** One switch per type. A server that predates a type leaves it out; missing counts as on. */
export type NotificationPreferences = Partial<Record<PushEventType, boolean>>;

export async function getVapidPublicKey(): Promise<string> {
  const response = await apiFetch<{ publicKey: string }>('/push/vapid-public-key', { skipAuth: true });
  if (!response?.publicKey) throw new Error('Unexpected /push/vapid-public-key response');
  return response.publicKey;
}

/** Saves (or refreshes) this device's subscription for the signed-in user. Idempotent by endpoint. */
export async function savePushSubscription(subscription: PushSubscriptionRequest): Promise<void> {
  await apiFetch('/push/subscriptions', { method: 'POST', body: subscription });
}

/** Removes this device's subscription. */
export async function deletePushSubscription(endpoint: string): Promise<void> {
  await apiFetch('/push/subscriptions', { method: 'DELETE', body: { endpoint } });
}

/** Which notification types the user wants (account-wide, all devices). All default to true. */
export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const response = await apiFetch<{ preferences: NotificationPreferences }>('/me/notification-preferences');
  if (!response?.preferences) throw new Error('Unexpected /me/notification-preferences response');
  return response.preferences;
}

/** Changes some preferences; returns all of them as saved. */
export async function updateNotificationPreferences(
  patch: Partial<NotificationPreferences>
): Promise<NotificationPreferences> {
  const response = await apiFetch<{ preferences: NotificationPreferences }>('/me/notification-preferences', {
    method: 'PATCH',
    body: patch,
  });
  if (!response?.preferences) throw new Error('Unexpected /me/notification-preferences response');
  return response.preferences;
}
