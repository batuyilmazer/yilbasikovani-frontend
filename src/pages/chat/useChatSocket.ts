import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { createChatSocket, isChatAuthError, markChatRead, normalizeChatError } from '../../api/chat';
import { describeErrorCode } from '../../api/errorMessages';
import { PUSH_TAGS } from '../../api/push';
import type { ChatErrorEvent, NewMessageEvent, SendMessageRequest } from '../../api/types';
import { isPageVisible, onAppResume } from '../../live/appResume';
import { notifyInBackground } from '../../pwa/attention';
import { reportError } from '../../utils/reportError';
import { CHAT_ERROR_MESSAGES, CONNECTION_FAILED_MESSAGE, MESSAGE_ERROR_CODES } from './chatText';

interface Options {
  /** This user's participant id (the user id); messages with it as sender are their own. */
  participantId: string | null;
  /** False in offline read-only mode or outside the chat phase: no socket then. */
  enabled: boolean;
  onMessage: (message: NewMessageEvent) => void;
  /** After a reconnect: fetch what was sent while the socket was down. */
  onReconnect: () => void;
  /** The server refused the last message; its text, to put back in the input. */
  onRejected: (text: string) => void;
}

/**
 * The `/chat` socket of the open chat page: connection state, Turkish error text, sending,
 * marking partner messages read, and a background notification for them.
 */
export function useChatSocket({ participantId, enabled, onMessage, onReconnect, onRejected }: Options) {
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const socketRef = useRef<Socket | null>(null);
  // Last message handed to the socket, put back in the input if the server rejects it.
  const lastSentRef = useRef('');

  const handleMessage = useEffectEvent(onMessage);
  const handleReconnect = useEffectEvent(onReconnect);
  const handleRejected = useEffectEvent(onRejected);

  useEffect(() => {
    if (!participantId || !enabled) return;

    // Set after a token refusal, while createChatSocket refreshes and reconnects.
    let reconnectingAfterAuthError = false;
    let socket: Socket;
    try {
      socket = createChatSocket({
        onRefreshFailed: () => {
          reconnectingAfterAuthError = false;
          setError(CONNECTION_FAILED_MESSAGE);
        },
      });
    } catch (err) {
      // Only thrown without an access token, i.e. the session is gone: the app is signing out
      // and the protected route leaves this page.
      reportError('chat socket', err);
      return;
    }
    socketRef.current = socket;

    let hasConnectedBefore = false;
    // Set when the server explained why it is about to close the connection.
    let closedWithReason = false;
    // A partner message arrived while the app was in the background: mark it read once the
    // user is back (the server counts it as unread until then, for the badge and push count).
    let unreadWhileHidden = false;
    let readTimer: ReturnType<typeof setTimeout> | undefined;
    const markReadSoon = () => {
      clearTimeout(readTimer);
      readTimer = setTimeout(() => {
        unreadWhileHidden = false;
        markChatRead().catch(() => {
          // Only affects the unread count; the next message or visit marks it again.
        });
      }, 1_000);
    };

    socket.on('connect', () => {
      closedWithReason = false;
      setConnected(true);
      setError('');
      if (hasConnectedBefore) handleReconnect();
      hasConnectedBefore = true;
    });

    socket.on('connect_error', (err: unknown) => {
      setConnected(false);
      // Transport problem: socket.io keeps retrying by itself.
      if (socket.active) {
        setError('Bağlantı kurulamadı, tekrar deneniyor...');
        return;
      }
      const chatError = normalizeChatError(err);
      // createChatSocket refreshes the session and reconnects once after a token refusal.
      if (isChatAuthError(chatError) && !reconnectingAfterAuthError) {
        reconnectingAfterAuthError = true;
        setError('Bağlantı yenileniyor...');
        return;
      }
      setError(describeErrorCode(chatError.code, CHAT_ERROR_MESSAGES));
    });

    socket.on('joinedRoom', () => {
      reconnectingAfterAuthError = false;
      setConnected(true);
      setError('');
    });

    socket.on('newMessage', (message: NewMessageEvent) => {
      handleMessage(message);
      if (message.senderId === participantId) {
        lastSentRef.current = '';
        return;
      }
      if (isPageVisible()) markReadSoon();
      else unreadWhileHidden = true;
      // Only a hint without the content, which could show on a lock screen.
      notifyInBackground({
        title: 'Yeni mesaj 💌',
        body: 'Secret Santa eşinden yeni bir mesajın var.',
        tag: PUSH_TAGS.newMessage,
        url: '/chat',
        type: 'newMessage',
      });
    });

    // Errors after connecting. Message errors keep the connection open; for the others
    // (phase closed, account suspended or deleted) the server disconnects right after.
    socket.on('error', (event: ChatErrorEvent) => {
      const chatError = normalizeChatError(event);
      if (MESSAGE_ERROR_CODES.has(chatError.code)) {
        if (lastSentRef.current) handleRejected(lastSentRef.current);
        lastSentRef.current = '';
      } else {
        closedWithReason = true;
      }
      setError(describeErrorCode(chatError.code, CHAT_ERROR_MESSAGES));
    });

    socket.on('disconnect', (reason) => {
      setConnected(false);
      // Keep the server's own reason (shown by the error handler) when it gave one.
      if (reconnectingAfterAuthError || closedWithReason) return;
      if (reason === 'io server disconnect') {
        setError('Bağlantı kesildi. Sayfayı yenileyip tekrar dene.');
      } else if (reason === 'transport close' || reason === 'ping timeout') {
        setError('Bağlantı koptu, tekrar deneniyor...');
      }
    });

    // socket.io does not reconnect after the server closed the connection; try again
    // when the user comes back to the app or the device is back online.
    const stopResume = onAppResume(() => {
      if (!socket.connected && !socket.active) socket.connect();
      if (unreadWhileHidden && isPageVisible()) markReadSoon();
    });

    return () => {
      stopResume();
      clearTimeout(readTimer);
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [participantId, enabled]);

  /**
   * Sends a message. The server answers with `newMessage` (to both sides) or an `error` event;
   * the `/chat` namespace has no acks. Returns false when nothing could be sent.
   */
  const send = (content: string): boolean => {
    const socket = socketRef.current;
    if (!socket?.connected) return false;
    const request: SendMessageRequest = { content };
    socket.emit('sendMessage', request);
    lastSentRef.current = content;
    setError('');
    return true;
  };

  return { connected, error, send };
}
