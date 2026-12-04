import type { Socket } from 'socket.io-client';
import { apiFetch } from './apiFetch';
import { createAuthedSocket, isSocketAuthError, normalizeSocketError } from './socket';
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

/** Reads a chat socket error; see {@link normalizeSocketError}. */
export const normalizeChatError = (event: unknown): ChatErrorEvent => normalizeSocketError(event);

/** True for errors caused by the access token (missing, invalid, expired or revoked). */
export const isChatAuthError = (event: ChatErrorEvent): boolean => isSocketAuthError(event);

/**
 * Creates the chat socket on the `/chat` namespace (see {@link createAuthedSocket}).
 * The backend checks the token, the phase and the match during the handshake. After
 * connecting, `joinedRoom` confirms the match room and re-arms the one token refresh.
 * @throws Error if there is no access token (user is not signed in)
 */
export function createChatSocket(): Socket {
  const { socket, settle } = createAuthedSocket(CHAT_NAMESPACE);
  socket.on('joinedRoom', settle);
  return socket;
}
