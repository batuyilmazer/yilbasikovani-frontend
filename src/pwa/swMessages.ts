import { emitLiveEvent, type LiveEventType } from '../live/liveEvents';
import { signalMatchChanged } from '../live/matchChanged';
import type { PushEventType, PushPayload } from '../api/push';

/** Messages posted by public/push-sw.js to open pages. */
export type ServiceWorkerMessage =
  | { source: 'yk-sw'; kind: 'push'; payload: Partial<PushPayload> }
  | { source: 'yk-sw'; kind: 'navigate'; url: string };

/** Data to refetch when a push arrives while a page is open. Types missing here change nothing on screen. */
export const LIVE_EVENT_FOR_PUSH: Partial<Record<PushEventType, LiveEventType>> = {
  matchReady: 'status',
  chatOpened: 'status',
  newMessage: 'chat',
  discoveryActivity: 'questions',
  eventUpdates: 'status',
  announcements: 'announcements',
};

const isServiceWorkerMessage = (data: unknown): data is ServiceWorkerMessage =>
  typeof data === 'object' && data !== null && (data as { source?: unknown }).source === 'yk-sw';

/** Handles one service worker message: push → live event, notification click → navigate. */
export function handleServiceWorkerMessage(data: unknown, navigate: (url: string) => void): void {
  if (!isServiceWorkerMessage(data)) return;
  if (data.kind === 'navigate') {
    // Only in-app paths; the service worker already strips other origins.
    if (typeof data.url === 'string' && data.url.startsWith('/') && !data.url.startsWith('//')) {
      navigate(data.url);
    }
    return;
  }
  const type = data.payload?.type;
  const liveEvent = type ? LIVE_EVENT_FOR_PUSH[type] : undefined;
  if (liveEvent) emitLiveEvent(liveEvent);
  // Sent at the reveal and again when the user gets a new partner.
  if (type === 'matchReady') signalMatchChanged();
}

/** Listens to service worker messages. Returns a function that stops listening. */
export function listenToServiceWorker(navigate: (url: string) => void): () => void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return () => {};
  const onMessage = (event: MessageEvent) => handleServiceWorkerMessage(event.data, navigate);
  navigator.serviceWorker.addEventListener('message', onMessage);
  return () => navigator.serviceWorker.removeEventListener('message', onMessage);
}
