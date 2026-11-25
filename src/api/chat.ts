import { io, type Socket } from 'socket.io-client';
import { apiFetch, getAccessToken, refreshSession } from './apiFetch';
import { API_BASE_URL } from './config';
import type { ChatMessagesResponse } from './types';

/**
 * REST API  --- geçmiş mesajları getirir
 * @param limit Sayfa başına mesaj sayısı (1-100, def: 50)
 * @param offset Atlanacak mesaj sayısı (def: 0)
 */
export async function getChatMessages(
  limit: number = 50,
  offset: number = 0
): Promise<ChatMessagesResponse> {
  return apiFetch<ChatMessagesResponse>(
    `/chat/messages?limit=${limit}&offset=${offset}`
  );
}

/**
 * Creates the chat socket.
 * The access token is read on every (re)connection attempt, so automatic reconnects use
 * the current token instead of the one valid when the socket was created. When the server
 * refuses the handshake (typically an expired token), the session is refreshed once and
 * the socket reconnects; a second refusal in a row is left to the UI's connect_error handler.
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

  let retriedAfterRefresh = false;
  socket.on('connect', () => {
    retriedAfterRefresh = false;
  });
  socket.on('connect_error', () => {
    // socket.active stays true for transport errors (socket.io retries by itself);
    // it is false when the server's auth middleware refused the connection.
    if (socket.active || retriedAfterRefresh) return;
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
