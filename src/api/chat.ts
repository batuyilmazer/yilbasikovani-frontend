import { io, type Socket } from 'socket.io-client';
import { getAccessToken } from './apiFetch';
import { apiFetch } from './apiFetch';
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
 * Socket.IO bağlantısı oluştur
 * Access token socket.handshake.auth.accessToken ile gönderilir
 * @returns Socket.IO socket instance
 * @throws Error if access token not found
 */
export function createChatSocket(): Socket {
  const token = getAccessToken();

  if (!token) {
    throw new Error('Access token not found. Please login first.');
  }

  const socket = io(API_BASE_URL, {
    auth: {
      accessToken: token, // Backendde socket.handshake.auth.accessToken olarak alınacak
    },
    transports: ['websocket', 'polling'],
  });

  return socket;
}

