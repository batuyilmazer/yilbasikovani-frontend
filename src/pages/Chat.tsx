import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { createChatSocket, getChatMessages } from '../api/chat';
import { getMe } from '../api/auth';
import { getStatus } from '../api/status';
import { ChatAnnouncementModal } from '../components/ChatAnnouncementModal';
import type { Socket } from 'socket.io-client';
import type { ChatMessage, NewMessageEvent, SendMessageRequest, ChatErrorEvent, AppStatus } from '../api/types';
import './Chat.css';

const MAX_MESSAGE_LENGTH = 5000;

function Chat() {
  const { user, isOfflineSession } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [participantId, setParticipantId] = useState<string | null>(null);
  const [status, setStatus] = useState<AppStatus | null>(null);
  
  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sendButtonRef = useRef<HTMLButtonElement>(null);

  // Load status and participant ID
  useEffect(() => {
    const fetchData = async () => {
      try {
        const appStatus = await getStatus();
        setStatus(appStatus);

        // Check phase - Chat only available in DELIVERY_AND_CHAT_PHASE
        if (appStatus.currentState !== 'DELIVERY_AND_CHAT_PHASE') {
          setError('Chat şu anda aktif değil. Chat sadece hediyeleşme döneminde kullanılabilir.');
          setLoading(false);
          return;
        }

        // Get participant ID
        if (user?.participant) {
          setParticipantId(user.id); // User ID is the participant ID
        } else {
          // Fetch user data if not available
          const { user: meUser } = await getMe();
          if (meUser?.participant) {
            setParticipantId(meUser.id);
          } else {
            setError('Katılımcı bilgisi bulunamadı.');
            setLoading(false);
          }
        }
        } catch {
          setError('Veriler yüklenemedi. Lütfen tekrar deneyin.');
          setLoading(false);
        }
    };

    void fetchData();
  }, [user]);

  // Load initial messages
  useEffect(() => {
    const loadMessages = async () => {
      try {
        const response = await getChatMessages(100, 0);
        setMessages(response.messages);
        setLoading(false);
      } catch (err) {
        console.error('Mesajlar yüklenemedi:', err);
        setError('Mesajlar yüklenemedi. Lütfen tekrar deneyin.');
        setLoading(false);
      }
    };

    if (participantId) {
      void loadMessages();
    }
  }, [participantId]);

  // Setup Socket.IO connection
  // createChatSocket() automatically sends token via socket.handshake.auth.accessToken
  useEffect(() => {
    // In offline read-only mode there is no token; show cached history without a live socket.
    if (!participantId || isOfflineSession) return;

    let socket: Socket | null = null;

    try {
      // createChatSocket() automatically gets token from getAccessToken() 
      // and sends it via auth.accessToken (backend receives as socket.handshake.auth.accessToken)
      socket = createChatSocket();
      socketRef.current = socket;

      socket.on('connect', () => {
        setConnected(true);
        setError(''); // Clear any previous errors
      });

      socket.on('connect_error', () => {
        setError('Bağlantı hatası. Lütfen tekrar deneyin.');
        setConnected(false);
      });

      socket.on('joinedRoom', () => {
        setConnected(true);
        setError(''); // Clear any previous errors
      });

      socket.on('newMessage', (message: NewMessageEvent) => {
        setMessages((prev) => [...prev, message]);
      });

      socket.on('error', (error: ChatErrorEvent) => {
        setError(error.message || 'Bir hata oluştu.');
        setConnected(false);
      });

      socket.on('disconnect', (reason) => {
        setConnected(false);
        // If disconnected due to server error, show error message
        if (reason === 'io server disconnect' || reason === 'transport close') {
          setError('Bağlantı kesildi. Sayfayı yenileyip tekrar deneyin.');
        }
      });

      return () => {
        if (socket) {
          socket.disconnect();
        }
        socketRef.current = null;
      };
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : 'Chat bağlantısı kurulamadı. Lütfen tekrar deneyin.';
          setError(errorMessage);
          setLoading(false);
        }
  }, [participantId, isOfflineSession]);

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

  // Initial button sync - runs when component is ready (not loading, not error, refs available)
  useLayoutEffect(() => {
    // Only sync when component is fully rendered (not in loading/error states)
    if (loading || error) return;
    
    const textarea = textareaRef.current;
    const sendButton = sendButtonRef.current;
    
    if (textarea && sendButton) {
      // Calculate textarea height (should be 48px for empty textarea with min-height)
      const textareaHeight = textarea.offsetHeight || 48; // Fallback to 48 if 0
      const buttonHeight = sendButton.offsetHeight;
      
      if (textareaHeight > 0 && textareaHeight !== buttonHeight) {
        // Sync button to match textarea using !important to override CSS
        sendButton.style.setProperty('height', `${textareaHeight}px`, 'important');
        sendButton.style.setProperty('width', `${textareaHeight}px`, 'important');
        sendButton.style.setProperty('min-height', `${textareaHeight}px`, 'important');
        sendButton.style.setProperty('min-width', `${textareaHeight}px`, 'important');
      }
    }
  }, [loading, error]); // Re-run when loading/error state changes

  // Sync button size with textarea on window resize
  useEffect(() => {
    const textarea = textareaRef.current;
    const sendButton = sendButtonRef.current;
    
    if (textarea && sendButton) {
      const syncSize = () => {
        // Use requestAnimationFrame to ensure DOM is fully rendered
        requestAnimationFrame(() => {
          const textareaHeight = textarea.offsetHeight;
          if (textareaHeight > 0) {
            sendButton.style.setProperty('height', `${textareaHeight}px`, 'important');
            sendButton.style.setProperty('width', `${textareaHeight}px`, 'important');
            sendButton.style.setProperty('min-height', `${textareaHeight}px`, 'important');
            sendButton.style.setProperty('min-width', `${textareaHeight}px`, 'important');
          }
        });
      };
      
      // Sync on window resize
      window.addEventListener('resize', syncSize);
      
      return () => {
        window.removeEventListener('resize', syncSize);
      };
    }
  }, []);

  // Auto-resize textarea based on content
  // This runs on mount (newMessage starts as '') and whenever newMessage changes
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      // Reset height to auto to get the correct scrollHeight
      textarea.style.height = 'auto';
      
      // Calculate max height for 3 lines (line-height * 3 + padding)
      const computedStyle = window.getComputedStyle(textarea);
      const lineHeight = parseFloat(computedStyle.lineHeight) || 24; // 1rem * 1.5 = 24px
      const paddingTop = parseFloat(computedStyle.paddingTop) || 12; // 0.75rem = 12px
      const paddingBottom = parseFloat(computedStyle.paddingBottom) || 12; // 0.75rem = 12px
      const maxHeightFor3Lines = lineHeight * 3 + paddingTop + paddingBottom; // 3 satır + padding
      
      const scrollHeight = textarea.scrollHeight;
      const finalHeight = Math.min(scrollHeight, maxHeightFor3Lines);
      
      // Set height based on scrollHeight, but respect max-height for 3 lines
      textarea.style.height = `${finalHeight}px`;
      
      // Hide scrollbar if content fits in 3 lines (scrollHeight <= maxHeightFor3Lines)
      // Show scrollbar only if content exceeds 3 lines
      // Use !important to override any CSS rules
      if (scrollHeight <= maxHeightFor3Lines) {
        textarea.style.setProperty('overflow-y', 'hidden', 'important');
      } else {
        textarea.style.setProperty('overflow-y', 'auto', 'important');
      }

      // Sync button size with textarea height immediately after setting height
      // Use requestAnimationFrame to ensure textarea height is fully rendered
      const sendButton = sendButtonRef.current;
      if (sendButton) {
        // Sync immediately using the finalHeight we just calculated
        // This ensures button matches textarea even when empty
        sendButton.style.height = `${finalHeight}px`;
        sendButton.style.width = `${finalHeight}px`;
        sendButton.style.minHeight = `${finalHeight}px`;
        sendButton.style.minWidth = `${finalHeight}px`;
        
        // Force a reflow to ensure styles are applied
        void sendButton.offsetHeight;
        
        // Then verify with requestAnimationFrame and adjust if needed
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const textareaHeight = textarea.offsetHeight;
            const buttonHeight = sendButton.offsetHeight;
            if (textareaHeight > 0 && textareaHeight !== buttonHeight) {
              // Adjust if there's a mismatch - use !important to override any CSS
              sendButton.style.setProperty('height', `${textareaHeight}px`, 'important');
              sendButton.style.setProperty('width', `${textareaHeight}px`, 'important');
              sendButton.style.setProperty('min-height', `${textareaHeight}px`, 'important');
              sendButton.style.setProperty('min-width', `${textareaHeight}px`, 'important');
            }
          });
        });
      }
    }
  }, [newMessage]);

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
      setNewMessage('');
        } catch {
          setError('Mesaj gönderilemedi. Lütfen tekrar deneyin.');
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

  if (loading) {
    return (
      <div className="chat-container">
        <div className="chat-container-inner">
          <div className="chat-loading">Yükleniyor...</div>
        </div>
      </div>
    );
  }

  // Phase check - Chat only available in DELIVERY_AND_CHAT_PHASE
  if (status && status.currentState !== 'DELIVERY_AND_CHAT_PHASE') {
    return (
      <div className="chat-container">
        <div className="chat-container-inner">
          <Link to="/match-profile" className="chat-back-link">
            &lt; Geri
          </Link>
          <div className="chat-error">
            Chat şu anda aktif değil. Chat sadece hediyeleşme döneminde kullanılabilir.
          </div>
        </div>
      </div>
    );
  }

  if (error && !connected && !participantId) {
    return (
      <div className="chat-container">
        <div className="chat-container-inner">
          <Link to="/match-profile" className="chat-back-link">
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
        title="Önemli Uyarı"
        content={
          <div className="chat-announcement-content">
            <p>Chat fonksiyonu buluşmanızı kolay bir şekilde ayarlamanız için eklenmiştir.</p>
            <p>Özel ve hassas bilgilerinizi buradan paylaşmayın.</p>
            <p>Buluşmanızı kampüsün kalabalık noktalarında gerçekleştirmenizi şiddetle tavsiye ederiz.</p>
            <p>Eğer match'iniz inaktifse, nerede buluşacağınıza karar veremiyorsanız ya da eğlenceli bir hediyeleşme deneyimi yaşamak istiyorsanız 26 Aralık 17:00'da İTÜ Ayazağa MekanSAL'da düzenleyeceğimiz etkinliğimize davetlisiniz.</p>
            <p>Match'iniz inaktifse veHediyenizi hazırlamış olsanız bile bu etkinlikte rastgele bir hediyeleşme deneyimi yaşayabileceksiniz.</p>
          </div>
        }
      />
      <div className="chat-container">
        <div className="chat-container-inner">
        <Link to="/match-profile" className="chat-back-link">
          &lt; Geri
        </Link>

        <div className="chat-header">
          <h1 className="chat-title">Mesajlaşma</h1>
          {!connected && (
            <div className="chat-status chat-status--disconnected">
              ○ Bağlantı yok
            </div>
          )}
        </div>

        <div className="chat-body">
          <div className="chat-messages" ref={messagesContainerRef}>
            {messages.length === 0 ? (
              <div className="chat-empty">Henüz mesaj yok. İlk mesajı sen gönder!</div>
            ) : (
              messages.map((message) => {
                const own = isOwnMessage(message);
                return (
                  <div key={message.id} className={`chat-message ${own ? 'chat-message--own' : 'chat-message--other'}`}>
                    <div className="chat-message-header">
                      <span className="chat-message-sender">
                        {own ? 'Sen' : 'Eşleştiğin Kişi'}
                      </span>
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
