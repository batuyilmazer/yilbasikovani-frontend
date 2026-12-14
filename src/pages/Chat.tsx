import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMe } from '../api/auth';
import { describeApiError } from '../api/errorMessages';
import type { ChatMessage } from '../api/types';
import { ChatAnnouncementModal } from '../components/ChatAnnouncementModal';
import { CHAT_NOTICE } from '../config/event';
import { useAuth } from '../contexts/useAuth';
import { isFeatureOpen } from '../status/phaseConfig';
import { useAppStatus } from '../status/useAppStatus';
import { ChatMessageList } from './chat/ChatMessageList';
import { CHAT_CLOSED_MESSAGE, MAX_MESSAGE_LENGTH } from './chat/chatText';
import { withOutgoing } from './chat/outbox';
import { useAutosizeTextarea } from './chat/useAutosizeTextarea';
import { useChatHistory } from './chat/useChatHistory';
import { useChatSocket } from './chat/useChatSocket';
import { useOutbox } from './chat/useOutbox';
import { useStickToBottom } from './chat/useStickToBottom';
import './Chat.css';

/**
 * This user's participant id (the user id), once the chat phase is open. Read from the signed-in
 * user, or from /me when the stored user has no participant record yet.
 */
function useParticipantId(enabled: boolean) {
  const { user } = useAuth();
  const [fetched, setFetched] = useState<{ id: string | null; error: string } | null>(null);
  const known = user?.participant ? user.id : null;

  useEffect(() => {
    if (!enabled || known) return;
    let cancelled = false;
    getMe()
      .then(({ user: me }) => {
        if (cancelled) return;
        setFetched(
          me?.participant ? { id: me.id, error: '' } : { id: null, error: 'Katılımcı bilgisi bulunamadı.' }
        );
      })
      .catch((err: unknown) => {
        if (!cancelled) setFetched({ id: null, error: describeApiError(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, known]);

  return { participantId: known ?? fetched?.id ?? null, error: known ? '' : (fetched?.error ?? '') };
}

function ChatShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="chat-container">
      <div className="chat-container-inner">
        <Link to="/match" className="chat-back-link">
          &lt; Geri
        </Link>
        {children}
      </div>
    </div>
  );
}

function Chat() {
  const { isOfflineSession } = useAuth();
  // Live phase: the page opens or closes by itself when the chat phase starts or ends.
  const { phase, loading: statusLoading, error: statusError } = useAppStatus();
  const chatOpen = isFeatureOpen('chat', phase);

  const { participantId, error: participantError } = useParticipantId(chatOpen);
  const history = useChatHistory(!!participantId && chatOpen);
  const [draft, setDraft] = useState('');

  const isOwn = (message: ChatMessage) => participantId !== null && message.senderId === participantId;

  // In offline read-only mode there is no token: cached history without a live socket.
  const chat = useChatSocket({
    participantId,
    enabled: chatOpen && !isOfflineSession,
    onMessage: (message) => history.add([message]),
    onReconnect: () => {
      history.catchUp().catch(() => {
        // The next resume or reconnect tries again.
      });
    },
  });
  const outbox = useOutbox({
    send: chat.send,
    messages: history.messages,
    isOwn,
    onSaved: (message) => history.add([message]),
  });
  const messages = withOutgoing(history.messages, outbox.outgoing, participantId);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sendButtonRef = useRef<HTMLButtonElement>(null);
  const { containerRef: messagesRef, newBelow, scrollToBottom } = useStickToBottom(messages, isOwn);
  useAutosizeTextarea(textareaRef, sendButtonRef, draft);

  const trimmed = draft.trim();
  const canSend = chat.connected && trimmed.length > 0 && trimmed.length <= MAX_MESSAGE_LENGTH;

  const send = (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!canSend) return;
    outbox.submit(trimmed);
    setDraft('');
  };

  const awaitingParticipant = chatOpen && !participantId && !participantError;
  if (statusLoading || awaitingParticipant || (participantId && chatOpen && history.loading)) {
    return (
      <div className="chat-container">
        <div className="chat-container-inner">
          <div className="chat-loading">Yükleniyor...</div>
        </div>
      </div>
    );
  }

  if (!chatOpen) {
    const statusUnavailable = !phase && !!statusError;
    return (
      <ChatShell>
        <div className="chat-error">
          {statusUnavailable
            ? 'Veriler yüklenemedi. Bağlantı düzelince sayfa kendiliğinden güncellenecek.'
            : CHAT_CLOSED_MESSAGE}
        </div>
      </ChatShell>
    );
  }

  const fatalError = participantError || history.error;
  if (fatalError) {
    return (
      <ChatShell>
        <div className="chat-error">{fatalError}</div>
      </ChatShell>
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
      <ChatShell>
        <div className="chat-header">
          <h1 className="chat-title">Mesajlaşma</h1>
          {!chat.connected && <div className="chat-status chat-status--disconnected">○ Bağlantı yok</div>}
        </div>

        <div className="chat-body">
          <ChatMessageList
            messages={messages}
            outgoing={outbox.outgoing}
            canRetry={chat.connected}
            onRetry={outbox.retry}
            onDiscard={(item) => outbox.remove(item.localId)}
            isOwn={isOwn}
            containerRef={messagesRef}
            hasMore={history.hasMore}
            loadingOlder={history.loadingOlder}
            olderError={history.olderError}
            onLoadOlder={() => void history.loadOlder()}
          />
          {newBelow && (
            <button type="button" className="chat-new-below" onClick={scrollToBottom}>
              Yeni mesaj ↓
            </button>
          )}

          {chat.error && (
            <p className="chat-inline-error" role="alert">
              {chat.error}
            </p>
          )}

          <form className="chat-input-form" onSubmit={send}>
            <div className="chat-input-wrapper">
              <textarea
                ref={textareaRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    send();
                  }
                }}
                placeholder="Mesajını yaz..."
                aria-label="Mesajın"
                maxLength={MAX_MESSAGE_LENGTH}
                disabled={!chat.connected}
                className="chat-input"
                rows={1}
              />
            </div>
            <button
              ref={sendButtonRef}
              type="submit"
              disabled={!canSend}
              className="chat-send-button"
              aria-label="Mesaj gönder"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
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
      </ChatShell>
    </>
  );
}

export default Chat;
