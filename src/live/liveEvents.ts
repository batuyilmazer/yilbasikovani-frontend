/**
 * In-app signals that some server data changed and should be fetched again.
 *
 * Sources: the app-wide `/live` socket (src/live/liveSocket.ts, backend #16) and push messages
 * forwarded by the service worker (src/pwa/swMessages.ts). Consumers do not care where a signal
 * came from; they refetch on it (see useLiveRefresh and the status store).
 */
export type LiveEventType =
  /** Phase or dates may have changed: refetch /status. */
  | 'status'
  /** A chat message arrived for the current user. */
  | 'chat'
  /** The unread message count changed (new message, or read on another device). */
  | 'unread'
  /** The partner answered a discovery question, or an admin changed the questions. */
  | 'questions'
  /** An announcement was published for this user. */
  | 'announcements'
  /** Draw-guess news: a new drawing to guess, or the match guessed this user's drawing. */
  | 'drawGuess'
  /** The user may have a new partner: refetch everything that belongs to the match. */
  | 'match';

export const LIVE_EVENT_TYPES: readonly LiveEventType[] = [
  'status',
  'chat',
  'unread',
  'questions',
  'announcements',
  'drawGuess',
  'match',
];

const bus = new EventTarget();

export function emitLiveEvent(type: LiveEventType): void {
  bus.dispatchEvent(new Event(type));
}

/** Calls `listener` on each `type` signal. Returns an unsubscribe function. */
export function onLiveEvent(type: LiveEventType, listener: () => void): () => void {
  bus.addEventListener(type, listener);
  return () => bus.removeEventListener(type, listener);
}
