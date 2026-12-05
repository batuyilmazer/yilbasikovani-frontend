import {
  type PushEventType,
  deletePushSubscription,
  getVapidPublicKey,
  savePushSubscription,
  type PushSubscriptionRequest,
} from '../api/push';
import { isServerFeatureAvailable } from '../status/serverFeatures';
import { isNotificationTypeEnabled } from './preferencesStore';

/**
 * Notification settings for this device.
 *
 * - Local notifications: shown by the app itself while it runs in the background (phase
 *   change noticed by the status timer, chat message on an open socket, new discovery
 *   question found by polling). Need only the browser permission.
 * - Web Push: delivered by the server even when the app is closed. Used only while
 *   the backend's `push` feature is available (GET /features); otherwise the push steps
 *   are skipped and only local notifications work.
 *
 * The user's choice is stored in localStorage, because a granted permission cannot be
 * revoked from script: "off" here means the app stops showing notifications and removes
 * its push subscription.
 */

const PREF_KEY = 'notifications_enabled_v1';
const ICON = '/favicon/android-chrome-192x192.png';

export type NotificationState = 'unsupported' | 'denied' | 'off' | 'on';

export interface LocalNotification {
  title: string;
  body: string;
  /** Notifications with the same tag replace each other; push messages use the same tags. */
  tag: string;
  /** In-app path opened when the notification is clicked. */
  url: string;
  /**
   * The notification preference that covers it, if any. When the user turned that type off,
   * the notification is not shown. Without a type it is always shown.
   */
  type?: PushEventType;
}

/** False when the user turned off the preference covering this notification. */
export const isNotificationWanted = ({ type }: Pick<LocalNotification, 'type'>): boolean =>
  !type || isNotificationTypeEnabled(type);

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;
}

export const pushSupported = (): boolean =>
  isServerFeatureAvailable('push') &&
  notificationsSupported() &&
  typeof window !== 'undefined' &&
  'PushManager' in window;

function readPref(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) === 'on';
  } catch {
    return false;
  }
}

function writePref(on: boolean): void {
  try {
    if (on) localStorage.setItem(PREF_KEY, 'on');
    else localStorage.removeItem(PREF_KEY);
  } catch {
    // Storage unavailable (private mode): the setting lasts for this page only.
  }
}

export function getNotificationState(): NotificationState {
  if (!notificationsSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.permission === 'granted' && readPref() ? 'on' : 'off';
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function toRequest(subscription: PushSubscription): PushSubscriptionRequest {
  const json = subscription.toJSON();
  return {
    endpoint: subscription.endpoint,
    expirationTime: subscription.expirationTime,
    keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' },
  };
}

/**
 * Makes sure this device has a push subscription and the server knows it. Safe to call on
 * every start: the server upserts by endpoint, and a rotated subscription is re-sent.
 * Resolves false when push is not available (not enabled, unsupported, no permission).
 */
export async function syncPushSubscription(): Promise<boolean> {
  if (!pushSupported() || getNotificationState() !== 'on') return false;
  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    const publicKey = await getVapidPublicKey();
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }
  await savePushSubscription(toRequest(subscription));
  return true;
}

/**
 * Removes this device's push subscription from the browser and the server. Called when
 * notifications are turned off and on logout, so the next user of the device does not get
 * the previous user's notifications. Never throws.
 */
export async function removePushSubscription(): Promise<void> {
  // Not gated on the server's `push` flag: a subscription made while it was on must still go
  // when it has been turned off since.
  if (!notificationsSupported() || !('PushManager' in window)) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    // Tell the server first: it needs the endpoint and a valid session.
    await deletePushSubscription(subscription.endpoint).catch(() => {});
    await subscription.unsubscribe();
  } catch {
    // Best effort: an orphaned subscription expires on the server when pushes start failing (410).
  }
}

export interface EnableResult {
  state: NotificationState;
  /** Whether a push subscription was registered with the server. */
  push: 'subscribed' | 'unavailable' | 'failed';
}

/** Asks for permission (must run in a click handler) and turns notifications on. */
export async function enableNotifications(): Promise<EnableResult> {
  if (!notificationsSupported()) return { state: 'unsupported', push: 'unavailable' };
  const permission =
    Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  if (permission !== 'granted') {
    return { state: permission === 'denied' ? 'denied' : 'off', push: 'unavailable' };
  }
  writePref(true);
  if (!pushSupported()) return { state: 'on', push: 'unavailable' };
  try {
    await syncPushSubscription();
    return { state: 'on', push: 'subscribed' };
  } catch {
    return { state: 'on', push: 'failed' };
  }
}

export async function disableNotifications(): Promise<void> {
  writePref(false);
  await removePushSubscription();
}

/** Shows a system notification through the service worker, if the user turned them on. */
export async function showLocalNotification(notification: LocalNotification): Promise<void> {
  const { title, body, tag, url } = notification;
  if (getNotificationState() !== 'on' || !isNotificationWanted(notification)) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration) {
      await registration.showNotification(title, { body, tag, icon: ICON, badge: ICON, data: { url } });
    } else {
      new Notification(title, { body, tag, icon: ICON });
    }
  } catch {
    // Notifications can fail (e.g. iOS outside an installed app); the badge still shows.
  }
}
