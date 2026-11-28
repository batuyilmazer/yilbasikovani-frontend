/**
 * In-app signals that some server data changed and should be fetched again.
 *
 * Sources today: push messages forwarded by the service worker (src/pwa/swMessages.ts).
 * Planned: user-level socket events (docs/backend/live-updates.md). Consumers do not care
 * where a signal came from; they refetch on it (see useLiveRefresh and the status store).
 */
export type LiveEventType =
  /** Phase or dates may have changed: refetch /status. */
  | 'status'
  /** A chat message arrived for the current user. */
  | 'chat'
  /** The partner asked or answered a discovery question. */
  | 'questions';

const bus = new EventTarget();

export function emitLiveEvent(type: LiveEventType): void {
  bus.dispatchEvent(new Event(type));
}

/** Calls `listener` on each `type` signal. Returns an unsubscribe function. */
export function onLiveEvent(type: LiveEventType, listener: () => void): () => void {
  bus.addEventListener(type, listener);
  return () => bus.removeEventListener(type, listener);
}
