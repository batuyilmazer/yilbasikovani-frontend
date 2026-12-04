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

/** Socket.IO namespace of the chat; the default namespace refuses connections. */
export const CHAT_NAMESPACE = '/chat';

/** Handshake refusals caused by the access token: worth one refresh and reconnect. */
const CHAT_AUTH_ERROR_CODES = new Set(['UNAUTHORIZED', 'NO_ACCESS_TOKEN']);

/**
 * Reads a socket error. The backend sends `{ code, message }` in `error` events and in
 * `connect_error` as `err.data`; anything else (transport errors) becomes UNKNOWN_ERROR.
 */
export function normalizeChatError(event: unknown): ChatErrorEvent {
  const body = (event && typeof event === 'object' && 'data' in event ? event.data : event) as
    Partial<ChatErrorEvent> | undefined;
  const code = typeof body?.code === 'string' && body.code ? body.code : 'UNKNOWN_ERROR';
  const message = typeof body?.message === 'string' ? body.message : '';
  return { code, message };
}

/** True for errors caused by the access token (missing, invalid, expired or revoked). */
export const isChatAuthError = (event: ChatErrorEvent): boolean => CHAT_AUTH_ERROR_CODES.has(event.code);

/**
 * Creates the chat socket on the `/chat` namespace.
 * The access token is read on every (re)connection attempt, so reconnects use the current
 * token instead of the one valid when the socket was created.
 *
 * The backend checks the token, the phase and the match during the handshake and refuses
 * with `connect_error` (`err.data = { code, message }`). On a token refusal the session is
 * refreshed once and the socket reconnects; other refusals and a second token refusal in a
 * row are left to the UI's handlers. After connecting, `joinedRoom` confirms the match room.
 * @throws Error if there is no access token (user is not signed in)
 */
export function createChatSocket(): Socket {
  if (!getAccessToken()) {
    throw new Error('Access token not found. Please login first.');
  }

  const socket = io(`${API_BASE_URL}${CHAT_NAMESPACE}`, {
    // Backend reads socket.handshake.auth.accessToken
    auth: (cb) => cb({ accessToken: getAccessToken() }),
    transports: ['websocket', 'polling'],
  });

  let retriedAfterRefresh = false;

  socket.on('joinedRoom', () => {
    retriedAfterRefresh = false;
  });
  socket.on('connect_error', (err: unknown) => {
    // socket.active stays true for transport errors (socket.io retries by itself);
    // it is false when a server middleware refused the connection.
    if (socket.active || retriedAfterRefresh) return;
    if (!isChatAuthError(normalizeChatError(err))) return;
    retriedAfterRefresh = true;
    void refreshSession()
      .then((refreshed) => {
        if (refreshed) socket.connect();
      })
      .catch(() => {
        // Offline or server error: nothing to retry with now.
      });
  });

  return socket;
}
