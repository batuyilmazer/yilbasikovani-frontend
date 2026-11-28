import { io, type Socket } from 'socket.io-client';
import { apiFetch, getAccessToken, refreshSession } from './apiFetch';
import { API_BASE_URL } from './config';
import type { ChatErrorEvent, ChatMessage, ChatMessagesResponse } from './types';

/**
 * REST API  --- geçmiş mesajları getirir
 * @param limit Sayfa başına mesaj sayısı (1-100, def: 50)
 * @param offset Atlanacak mesaj sayısı (def: 0)
 */
export async function getChatMessages(limit: number = 50, offset: number = 0): Promise<ChatMessagesResponse> {
  return apiFetch<ChatMessagesResponse>(`/chat/messages?limit=${limit}&offset=${offset}`);
}

/**
 * Adds `incoming` messages to `current`, dropping duplicates by id and keeping the list in
 * send order. Used when history is refetched after a reconnect, which overlaps with
 * messages already received on the socket. Returns `current` itself if nothing is new.
 */
export function mergeChatMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const known = new Set(current.map((message) => message.id));
  const added = incoming.filter((message) => !known.has(message.id));
  if (added.length === 0) return current;
  return [...current, ...added].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() || a.id.localeCompare(b.id)
  );
}

/** Socket error codes the backend sends when the access token is missing, invalid or expired. */
const CHAT_AUTH_ERROR_CODES = new Set(['UNAUTHORIZED', 'NO_ACCESS_TOKEN', 'INTERNAL_SERVER_ERROR']);

const isErrorCode = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Z]+(?:_[A-Z]+)*$/.test(value);

/**
 * Normalizes a socket `error` event. The backend sometimes swaps code and message
 * (see normalizeErrorPayload in apiFetch), so the code may arrive in `message`.
 */
export function normalizeChatError(event: Partial<ChatErrorEvent> | undefined): ChatErrorEvent {
  let code = event?.code ?? '';
  let message = event?.message ?? '';
  if (!isErrorCode(code) && isErrorCode(message)) [code, message] = [message, code];
  return { code: code || 'UNKNOWN_ERROR', message };
}

/**
 * True for socket errors caused by the access token. An expired token makes the backend's
 * jwt.verify throw a non-HttpError, which reaches the client as INTERNAL_SERVER_ERROR.
 */
export const isChatAuthError = (event: ChatErrorEvent): boolean => CHAT_AUTH_ERROR_CODES.has(event.code);

/**
 * Creates the chat socket.
 * The access token is read on every (re)connection attempt, so reconnects use the current
 * token instead of the one valid when the socket was created.
 *
 * The backend accepts every handshake and checks the token afterwards: on failure it emits
 * `error` and disconnects the socket. When that happens before `joinedRoom` (or when a
 * handshake is refused with connect_error), the session is refreshed once and the socket
 * reconnects; a second failure in a row is left to the UI's handlers.
 * @throws Error if there is no access token (user is not signed in)
 */
export function createChatSocket(): Socket {
  if (!getAccessToken()) {
    throw new Error('Access token not found. Please login first.');
  }

  const socket = io(API_BASE_URL, {
    // Backend reads socket.handshake.auth.accessToken
    auth: (cb) => cb({ accessToken: getAccessToken() }),
    transports: ['websocket', 'polling'],
  });

  let joined = false;
  let retriedAfterRefresh = false;

  const refreshAndReconnect = () => {
    if (retriedAfterRefresh) return;
    retriedAfterRefresh = true;
    void refreshSession()
      .then((refreshed) => {
        if (!refreshed) return;
        if (socket.connected) socket.disconnect();
        socket.connect();
      })
      .catch(() => {
        // Offline or server error: nothing to retry with now.
      });
  };

  socket.on('connect', () => {
    joined = false;
  });
  socket.on('joinedRoom', () => {
    joined = true;
    retriedAfterRefresh = false;
  });
  socket.on('error', (event: ChatErrorEvent) => {
    if (!joined && isChatAuthError(normalizeChatError(event))) refreshAndReconnect();
  });
  socket.on('connect_error', () => {
    // socket.active stays true for transport errors (socket.io retries by itself);
    // it is false when a server middleware refused the connection.
    if (socket.active) return;
    refreshAndReconnect();
  });

  return socket;
}
