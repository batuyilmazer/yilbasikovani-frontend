import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { createChatSocket, isChatAuthError, markChatRead, normalizeChatError } from '../../api/chat';
import { describeErrorCode } from '../../api/errorMessages';
import { NOT_CONNECTED_CODE, SocketAckError, ackErrorCode, emitWithAck } from '../../api/socket';
import { PUSH_TAGS } from '../../api/push';
import type { ChatErrorEvent, ChatMessage, JoinedRoomEvent, NewMessageEvent } from '../../api/types';
import { isPageVisible, onAppResume } from '../../live/appResume';
import { notifyInBackground } from '../../pwa/attention';
import { reportError } from '../../utils/reportError';
import { readChatMatchId, saveChatMatchId } from './chatMatch';
import {
  CHAT_ERROR_MESSAGES,
  CLOSING_ERROR_CODES,
  CONNECTION_FAILED_MESSAGE,
  MATCH_CHANGED_CODE,
} from './chatText';

interface Options {
  /** This user's participant id (the user id); messages with it as sender are their own. */
  participantId: string | null;
  /** False in offline read-only mode or outside the chat phase: no socket then. */
  enabled: boolean;
  onMessage: (message: NewMessageEvent) => void;
  /** After a reconnect: fetch what was sent while the socket was down. */
  onReconnect: () => void;
  /** The user has another partner now: nothing of this chat may stay, this socket included. */
  onMatchChanged: () => void;
}

/**
 * The `/chat` socket of the open chat page: connection state, Turkish error text, sending,
 * marking partner messages read, and a background notification for them.
 */
export function useChatSocket({ participantId, enabled, onMessage, onReconnect, onMatchChanged }: Options) {
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const socketRef = useRef<Socket | null>(null);
  // Set when the server explained why it is about to close the connection.
  const closedWithReasonRef = useRef(false);

  const handleMessage = useEffectEvent(onMessage);
  const handleReconnect = useEffectEvent(onReconnect);
  const handleMatchChanged = useEffectEvent(onMatchChanged);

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
    // This tab's match; another tab may have stored the new one already.
    let joinedMatchId: string | null = null;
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
      closedWithReasonRef.current = false;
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

    socket.on('joinedRoom', ({ matchId }: JoinedRoomEvent) => {
      const previous = joinedMatchId ?? readChatMatchId(participantId);
      joinedMatchId = matchId;
      saveChatMatchId(participantId, matchId);
      if (previous && previous !== matchId) {
        handleMatchChanged();
        return;
      }
      reconnectingAfterAuthError = false;
      setConnected(true);
      setError('');
    });

    socket.on('newMessage', (message: NewMessageEvent) => {
      handleMessage(message);
      if (message.senderId === participantId) return;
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

    // Sent right before the server closes the connection by itself (account suspended or
    // deleted, or the user got a new partner). Errors about a message come in its ack, see `send`.
    socket.on('error', (event: ChatErrorEvent) => {
      const { code } = normalizeChatError(event);
      closedWithReasonRef.current = true;
      setError(describeErrorCode(code, CHAT_ERROR_MESSAGES));
      if (code !== MATCH_CHANGED_CODE) return;
      saveChatMatchId(participantId, null);
      handleMatchChanged();
    });

    socket.on('disconnect', (reason) => {
      setConnected(false);
      // Keep the server's own reason (shown by the error handler) when it gave one.
      if (reconnectingAfterAuthError || closedWithReasonRef.current) return;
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
   * Sends a message and resolves with the saved one from the server's ack (it also arrives as
   * `newMessage`, like on the partner's side). Rejects with a SocketAckError: the server's code,
   * ACK_TIMEOUT without an answer, or NOT_CONNECTED when nothing was sent.
   */
  const send = async (content: string): Promise<ChatMessage> => {
    const socket = socketRef.current;
    if (!socket?.connected)
      throw new SocketAckError({ code: NOT_CONNECTED_CODE, message: 'The chat is not connected.' });
    setError('');
    try {
      const { message } = await emitWithAck<{ message: ChatMessage }>(socket, 'sendMessage', { content });
      return message;
    } catch (err) {
      const code = ackErrorCode(err);
      // Only if this chat is still open: the socket's own `error` event may have come first.
      if (code === MATCH_CHANGED_CODE && participantId && socketRef.current === socket) {
        saveChatMatchId(participantId, null);
        onMatchChanged();
      }
      if (CLOSING_ERROR_CODES.has(code)) {
        // The server disconnects right after this answer: say why under the list too.
        closedWithReasonRef.current = true;
        setError(describeErrorCode(code, CHAT_ERROR_MESSAGES));
      }
      throw err;
    }
  };

  return { connected, error, send };
}
