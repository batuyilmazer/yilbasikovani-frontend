import { apiFetch } from './apiFetch';

/**
 * Web Push endpoints. The backend side is specified in docs/backend/live-updates.md;
 * the frontend only calls them when VITE_PUSH_ENABLED is "true" (see PUSH_ENABLED).
 */

/** Push is wired up only once the backend ships the endpoints below. */
export const PUSH_ENABLED = import.meta.env.VITE_PUSH_ENABLED === 'true';

/** Notification types the backend sends; each one is also a preference the user can turn off. */
export const PUSH_TYPES = ['announcements', 'matchReady', 'chatOpened', 'newMessage', 'gameInvites'] as const;
export type PushEventType = (typeof PUSH_TYPES)[number];

/**
 * Tags the backend puts on its automatic pushes. The app's own background notifications use
 * the same tags, so a push and a local notification about the same thing replace each other.
 */
export const PUSH_TAGS = {
  matchReady: 'match-ready',
  chatOpened: 'chat-opened',
  newMessage: 'new-message',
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
  /** Number to show on the app icon. The backend does not send it yet; without it the icon gets a dot. */
  badgeCount?: number;
}

/** Body of `POST /push/subscriptions`: the browser's PushSubscription.toJSON(). */
export interface PushSubscriptionRequest {
  endpoint: string;
  expirationTime: number | null;
  keys: { p256dh: string; auth: string };
}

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
