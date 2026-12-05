import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import {
  createChatSocket,
  getChatMessages,
  markChatRead,
  isChatAuthError,
  mergeChatMessages,
  normalizeChatError,
} from '../api/chat';
import { getMe } from '../api/auth';
import { describeApiError, describeErrorCode } from '../api/errorMessages';
import { isPageVisible, onAppResume } from '../live/appResume';
import { useLiveRefresh } from '../live/useLiveRefresh';
import { PUSH_TAGS } from '../api/push';
import { notifyInBackground } from '../pwa/attention';
import { isFeatureOpen } from '../status/phaseConfig';
import { useAppStatus } from '../status/useAppStatus';
import { ChatAnnouncementModal } from '../components/ChatAnnouncementModal';
import { CHAT_NOTICE } from '../config/event';
import type { Socket } from 'socket.io-client';
import type { ChatMessage, NewMessageEvent, SendMessageRequest, ChatErrorEvent } from '../api/types';
import './Chat.css';

const MAX_MESSAGE_LENGTH = 5000;
const HISTORY_LIMIT = 100;

const CHAT_CLOSED_MESSAGE = 'Chat şu anda kapalı. Chat sadece hediyeleşme döneminde açık.';
const CONNECTION_FAILED_MESSAGE = 'Chat bağlantısı kurulamadı. Sayfayı yenileyip tekrar dene.';

/** Chat wording for backend codes (REST, handshake refusals and socket `error` events). */
const CHAT_ERROR_MESSAGES: Record<string, string> = {
  PHASE_NOT_OPEN: CHAT_CLOSED_MESSAGE,
  MATCH_NOT_FOUND: 'Sana ait bir eşleşme bulunamadı, bu yüzden chat odan yok.',
  PARTICIPANT_NOT_FOUND: 'Katılımcı kaydın bulunamadı, bu yüzden chat odana bağlanılamadı.',
  INVALID_MESSAGE_DATA: `Mesajın gönderilemedi: mesaj boş olamaz ve en fazla ${MAX_MESSAGE_LENGTH} karakter olabilir.`,
  DB_SAVE_ERROR: 'Mesajın kaydedilemedi. Lütfen tekrar gönder.',
  RATE_LIMITED: 'Çok hızlı mesaj gönderiyorsun. Birkaç saniye bekleyip tekrar dene.',
  INVALID_SOCKET_STATE: 'Bağlantıda bir sorun oluştu. Sayfayı yenileyip tekrar dene.',
  // Token refusals that remain after one refresh-and-reconnect attempt.
  UNAUTHORIZED: CONNECTION_FAILED_MESSAGE,
  NO_ACCESS_TOKEN: CONNECTION_FAILED_MESSAGE,
  INTERNAL_SERVER_ERROR: 'Chat sunucusunda bir sorun oluştu. Lütfen biraz sonra tekrar dene.',
  UNKNOWN_ERROR: CONNECTION_FAILED_MESSAGE,
};

/** Errors about one message: the connection stays open and the text goes back to the input. */
const MESSAGE_ERROR_CODES = new Set(['INVALID_MESSAGE_DATA', 'DB_SAVE_ERROR', 'RATE_LIMITED']);

function Chat() {
  const { user, isOfflineSession } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [participantId, setParticipantId] = useState<string | null>(null);
  // Live phase: the page opens or closes by itself when the chat phase starts or ends.
  const { phase, loading: statusLoading, error: statusError } = useAppStatus();
  const chatOpen = isFeatureOpen('chat', phase);

  const socketRef = useRef<Socket | null>(null);
  // Last message handed to the socket, put back in the input if the server rejects it.
  const lastSentRef = useRef('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sendButtonRef = useRef<HTMLButtonElement>(null);

  // Load the participant ID once the chat phase is open
  useEffect(() => {
    if (!chatOpen) return;
    let cancelled = false;
    const fetchData = async () => {
      try {
        if (user?.participant) {
          setParticipantId(user.id); // User ID is the participant ID
          return;
        }
        // Fetch user data if not available
        const { user: meUser } = await getMe();
        if (cancelled) return;
        if (meUser?.participant) {
          setParticipantId(meUser.id);
        } else {
          setError('Katılımcı bilgisi bulunamadı.');
          setLoading(false);
        }
      } catch (err) {
        if (cancelled) return;
        setError(describeApiError(err));
        setLoading(false);
      }
    };

    void fetchData();
    return () => {
      cancelled = true;
    };
  }, [user, chatOpen]);

  // Load initial messages
  useEffect(() => {
    let cancelled = false;
    const loadMessages = async () => {
      try {
        const response = await getChatMessages(HISTORY_LIMIT, 0);
        if (cancelled) return;
        setMessages((current) => mergeChatMessages(current, response.messages));
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        console.error('Mesajlar yüklenemedi:', err);
        setError(describeApiError(err, CHAT_ERROR_MESSAGES));
        setLoading(false);
      }
    };

    if (participantId && chatOpen) {
      void loadMessages();
    }
    return () => {
      cancelled = true;
    };
  }, [participantId, chatOpen]);

  // Catch up on messages missed while the socket was down or the app was in the
  // background, and on a push signal for a new message. Failures keep the current list.
  useLiveRefresh(
    async () => {
      const response = await getChatMessages(HISTORY_LIMIT, 0);
      setMessages((current) => mergeChatMessages(current, response.messages));
    },
    { events: ['chat'], enabled: !!participantId && chatOpen }
  );

  // Setup Socket.IO connection
  // createChatSocket() automatically sends token via socket.handshake.auth.accessToken
  useEffect(() => {
    // In offline read-only mode there is no token; show cached history without a live socket.
    if (!participantId || isOfflineSession || !chatOpen) return;

    let socket: Socket | null = null;
    let stopResume: (() => void) | null = null;
    let hasConnectedBefore = false;
    // Set after a token refusal, while createChatSocket refreshes and reconnects.
    let reconnectingAfterAuthError = false;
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
        void markChatRead().catch(() => {
          // Only affects the unread count; the next message or visit marks it again.
        });
      }, 1_000);
    };

    try {
      // createChatSocket() automatically gets token from getAccessToken()
      // and sends it via auth.accessToken (backend receives as socket.handshake.auth.accessToken)
      socket = createChatSocket();
      socketRef.current = socket;

      socket.on('connect', () => {
        closedWithReason = false;
        setConnected(true);
        setError(''); // Clear any previous errors
        // After a reconnect, fetch what was sent while the socket was down.
        if (hasConnectedBefore) {
          getChatMessages(HISTORY_LIMIT, 0)
            .then((response) => setMessages((current) => mergeChatMessages(current, response.messages)))
            .catch(() => {
              // The next resume or reconnect tries again.
            });
        }
        hasConnectedBefore = true;
      });

      const liveSocket = socket;
      socket.on('connect_error', (err: unknown) => {
        setConnected(false);
        // Transport problem: socket.io keeps retrying by itself.
        if (liveSocket.active) {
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
        setError(''); // Clear any previous errors
      });

      socket.on('newMessage', (message: NewMessageEvent) => {
        setMessages((prev) => mergeChatMessages(prev, [message]));
        if (message.senderId === participantId) {
          lastSentRef.current = '';
        } else {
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
        }
      });

      // Errors after connecting. Message errors keep the connection open; for the others
      // (phase closed, account suspended or deleted) the server disconnects right after.
      socket.on('error', (event: ChatErrorEvent) => {
        const chatError = normalizeChatError(event);
        if (MESSAGE_ERROR_CODES.has(chatError.code)) {
          const unsent = lastSentRef.current;
          if (unsent) setNewMessage((current) => current || unsent);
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
      stopResume = onAppResume(() => {
        if (!liveSocket.connected && !liveSocket.active) liveSocket.connect();
        if (unreadWhileHidden && isPageVisible()) markReadSoon();
      });

      return () => {
        stopResume?.();
        clearTimeout(readTimer);
        if (socket) {
          socket.disconnect();
        }
        socketRef.current = null;
      };
    } catch (err) {
      // Only thrown without an access token, i.e. the session is gone.
      console.error('Chat socket could not be created:', err);
      setError(CONNECTION_FAILED_MESSAGE);
      setLoading(false);
    }
  }, [participantId, isOfflineSession, chatOpen]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    const messagesContainer = messagesContainerRef.current;
    if (messagesEndRef.current && messagesContainer) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
      // Scrollbar'ı gizle (en alta scroll yapıldığı için)
      setTimeout(() => {
        messagesContainer.classList.remove('show-scrollbar');
      }, 300); // Smooth scroll tamamlanana kadar bekle
    }
  }, [messages]);

  // Control scrollbar visibility based on scroll position
  useEffect(() => {
    const messagesContainer = messagesContainerRef.current;
    if (!messagesContainer) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = messagesContainer;
      const isAtBottom = Math.abs(scrollHeight - scrollTop - clientHeight) < 5; // 5px tolerance

      if (isAtBottom) {
        messagesContainer.classList.remove('show-scrollbar');
      } else {
        messagesContainer.classList.add('show-scrollbar');
      }
    };

    messagesContainer.addEventListener('scroll', handleScroll);

    // Check initial state
    handleScroll();

    return () => {
      messagesContainer.removeEventListener('scroll', handleScroll);
    };
  }, [messages]);

  // Grow the textarea with its content up to 3 lines, and keep the square send button
  // as tall as the textarea (the button reads --chat-input-height in Chat.css).
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    const sendButton = sendButtonRef.current;
    if (!textarea || !sendButton) return;

    const fit = () => {
      textarea.style.height = 'auto';
      const style = window.getComputedStyle(textarea);
      const lineHeight = parseFloat(style.lineHeight) || 24;
      const padding = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
      const border = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
      // box-sizing is border-box, so the height includes padding and border.
      const maxHeight = lineHeight * 3 + padding + border;
      const contentHeight = textarea.scrollHeight + border;

      textarea.style.height = `${Math.min(contentHeight, maxHeight)}px`;
      textarea.style.overflowY = contentHeight > maxHeight ? 'auto' : 'hidden';
      sendButton.style.setProperty('--chat-input-height', `${textarea.offsetHeight}px`);
    };

    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [newMessage, loading, error]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();

    if (!newMessage.trim() || sending || !socketRef.current || !connected) {
      return;
    }

    const trimmedMessage = newMessage.trim();
    if (trimmedMessage.length === 0 || trimmedMessage.length > MAX_MESSAGE_LENGTH) {
      return;
    }

    setSending(true);
    try {
      const messageData: SendMessageRequest = {
        content: trimmedMessage,
      };

      socketRef.current.emit('sendMessage', messageData);
      lastSentRef.current = trimmedMessage;
      setError('');
      setNewMessage('');
    } catch {
      setError('Mesajın gönderilemedi. Lütfen tekrar dene.');
    } finally {
      setSending(false);
    }
  };

  const isOwnMessage = (message: ChatMessage): boolean => {
    return participantId !== null && message.senderId === participantId;
  };

  const formatTime = (dateString: string): string => {
    const date = new Date(dateString);
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  if (statusLoading || (chatOpen && loading)) {
    return (
      <div className="chat-container">
        <div className="chat-container-inner">
          <div className="chat-loading">Yükleniyor...</div>
        </div>
      </div>
    );
  }

  // Phase check - Chat only available in DELIVERY_AND_CHAT_PHASE
  if (!chatOpen) {
    const statusUnavailable = !phase && !!statusError;
    return (
      <div className="chat-container">
        <div className="chat-container-inner">
          <Link to="/match" className="chat-back-link">
            &lt; Geri
          </Link>
          <div className="chat-error">
            {statusUnavailable
              ? 'Veriler yüklenemedi. Bağlantı düzelince sayfa kendiliğinden güncellenecek.'
              : CHAT_CLOSED_MESSAGE}
          </div>
        </div>
      </div>
    );
  }

  if (error && !connected && !participantId) {
    return (
      <div className="chat-container">
        <div className="chat-container-inner">
          <Link to="/match" className="chat-back-link">
            &lt; Geri
          </Link>
          <div className="chat-error">{error}</div>
        </div>
      </div>
    );
  }

  return (
    <>
      <ChatAnnouncementModal
        title={CHAT_NOTICE.title}
        content={
          <div className="chat-announcement-content">
            {CHAT_NOTICE.paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        }
      />
      <div className="chat-container">
        <div className="chat-container-inner">
          <Link to="/match" className="chat-back-link">
            &lt; Geri
          </Link>

          <div className="chat-header">
            <h1 className="chat-title">Mesajlaşma</h1>
            {!connected && <div className="chat-status chat-status--disconnected">○ Bağlantı yok</div>}
          </div>

          <div className="chat-body">
            <div className="chat-messages" ref={messagesContainerRef}>
              {messages.length === 0 ? (
                <div className="chat-empty">Henüz mesaj yok. İlk mesajı sen gönder!</div>
              ) : (
                messages.map((message) => {
                  const own = isOwnMessage(message);
                  return (
                    <div
                      key={message.id}
                      className={`chat-message ${own ? 'chat-message--own' : 'chat-message--other'}`}
                    >
                      <div className="chat-message-header">
                        <span className="chat-message-sender">{own ? 'Sen' : 'Eşleştiğin Kişi'}</span>
                        <span className="chat-message-time">{formatTime(message.createdAt)}</span>
                      </div>
                      <div className="chat-message-content">{message.content}</div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <form className="chat-input-form" onSubmit={handleSendMessage}>
              <div className="chat-input-wrapper">
                <textarea
                  ref={textareaRef}
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage(e);
                    }
                  }}
                  placeholder="Mesajını yaz..."
                  maxLength={MAX_MESSAGE_LENGTH}
                  disabled={!connected || sending}
                  className="chat-input"
                  rows={1}
                />
              </div>
              <button
                ref={sendButtonRef}
                type="submit"
                onClick={handleSendMessage}
                disabled={!newMessage.trim() || sending || !connected}
                className="chat-send-button"
                aria-label="Mesaj gönder"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 20 20"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M3.33334 10L16.6667 10M16.6667 10L11.6667 5M16.6667 10L11.6667 15"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}

export default Chat;
