import type { Socket } from 'socket.io-client';
import { createAuthedSocket } from '../api/socket';
import { setLiveConnected as setConnected } from './liveConnection';
import { signalMatchChanged } from './matchChanged';
import { emitLiveEvent, LIVE_EVENT_TYPES, type LiveEventType } from './liveEvents';

/**
 * The app-wide `/live` socket (backend #16): server → client only, open in every phase while
 * the backend's `live` flag is on. Payloads are tiny; each event becomes an in-app refetch
 * signal (liveEvents.ts) and the pages load the real data over REST.
 *
 * `gameInvite` / `gameInviteClosed` are left out: GamesRuntime keeps the `/games` socket open
 * on every page while a game is available and already gets the invite events there.
 * A refusal (`FEATURE_DISABLED`, suspended account) stops the socket; the pages keep polling.
 * Loaded lazily by LiveBridge, so socket.io-client stays out of the main bundle.
 */
export const LIVE_NAMESPACE = '/live';

export const LIVE_EVENT_FOR_SOCKET: Readonly<Record<string, LiveEventType>> = {
  statusChanged: 'status',
  questionsChanged: 'questions',
  discoveryAnswered: 'questions',
  newMessage: 'chat',
  unreadCount: 'unread',
  announcementPublished: 'announcements',
  drawGuess: 'drawGuess',
};

/**
 * Wires a `/live` socket to the in-app signals. After a reconnect every signal fires once,
 * because the server keeps no history of what was missed while the socket was down.
 * @returns a function that closes the socket.
 */
export function attachLiveSocket(socket: Socket, settle: () => void = () => {}): () => void {
  let connectedBefore = false;
  socket.on('connect', () => {
    settle();
    setConnected(true);
    if (connectedBefore) LIVE_EVENT_TYPES.forEach(emitLiveEvent);
    connectedBefore = true;
  });
  socket.on('disconnect', () => setConnected(false));
  socket.on('connect_error', () => setConnected(false));
  socket.onAny((event: string) => {
    if (event === 'matchChanged') signalMatchChanged();
    const type = LIVE_EVENT_FOR_SOCKET[event];
    if (type) emitLiveEvent(type);
  });
  return () => {
    socket.removeAllListeners();
    socket.offAny();
    socket.disconnect();
    setConnected(false);
  };
}

/** Opens the `/live` socket with the current access token. Throws when signed out. */
export function connectLiveSocket(): () => void {
  const { socket, settle } = createAuthedSocket(LIVE_NAMESPACE);
  return attachLiveSocket(socket, settle);
}
