import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMe } from '../api/auth';
import { describeApiError } from '../api/errorMessages';
import type { ChatMessage } from '../api/types';
import { ChatAnnouncementModal } from '../components/ChatAnnouncementModal';
import { CHAT_NOTICE } from '../config/event';
import { useAuth } from '../contexts/useAuth';
import { signalMatchChanged } from '../live/matchChanged';
import { isFeatureOpen } from '../status/phaseConfig';
import { useAppStatus } from '../status/useAppStatus';
import { ChatMessageList } from './chat/ChatMessageList';
import { ChatReportDialog } from './chat/ChatReportDialog';
import { CHAT_CLOSED_MESSAGE, MATCH_CHANGED_CONNECTED, MATCH_CHANGED_CONNECTING } from './chat/chatText';
import { MessageForm } from './chat/MessageForm';
import { withOutgoing } from './chat/outbox';
import { ReportBar } from './chat/ReportBar';
import { useChatHistory } from './chat/useChatHistory';
import { useChatSocket } from './chat/useChatSocket';
import { useOutbox } from './chat/useOutbox';
import { useReportSelection } from './chat/useReportSelection';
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

interface ChatRoomProps {
  /** The partner changed while this page was open (or since the last visit). */
  partnerChanged: boolean;
  onMatchChanged: () => void;
}

/** The chat with one partner. */
function ChatRoom({ partnerChanged, onMatchChanged }: ChatRoomProps) {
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
    onMatchChanged,
  });
  const outbox = useOutbox({
    send: chat.send,
    messages: history.messages,
    isOwn,
    onSaved: (message) => history.add([message]),
  });
  const messages = withOutgoing(history.messages, outbox.outgoing, participantId);

  const { containerRef: messagesRef, newBelow, scrollToBottom } = useStickToBottom(messages, isOwn);

  const send = (content: string) => {
    outbox.submit(content);
    setDraft('');
  };

  // Only the partner's saved messages can be reported, and only online.
  const selection = useReportSelection();
  const [reporting, setReporting] = useState(false);
  const canReport = !isOfflineSession && history.messages.some((message) => !isOwn(message));
  const picked = history.messages.filter((message) => selection.ids?.includes(message.id));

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
          <div className="chat-header__side">
            {!chat.connected && <div className="chat-status chat-status--disconnected">○ Bağlantı yok</div>}
            {canReport && !selection.ids && (
              <button type="button" className="chat-pill-button" onClick={() => selection.start()}>
                Mesaj bildir
              </button>
            )}
          </div>
        </div>

        <div className="chat-body">
          <ChatMessageList
            messages={messages}
            outgoing={outbox.outgoing}
            canRetry={chat.connected}
            onRetry={outbox.retry}
            onDiscard={(item) => outbox.remove(item.localId)}
            isOwn={isOwn}
            selection={selection}
            canReport={canReport}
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

          {partnerChanged && (
            <p className="chat-inline-notice" role="status">
              {chat.connected ? MATCH_CHANGED_CONNECTED : MATCH_CHANGED_CONNECTING}
            </p>
          )}

          {chat.error && (
            <p className="chat-inline-error" role="alert">
              {chat.error}
            </p>
          )}

          {selection.ids ? (
            <ReportBar selection={selection} onReport={() => setReporting(true)} />
          ) : (
            <MessageForm draft={draft} onDraft={setDraft} connected={chat.connected} onSend={send} />
          )}
        </div>
      </ChatShell>
      {reporting && (
        <ChatReportDialog
          messages={picked}
          onClose={(sent) => {
            setReporting(false);
            if (sent) selection.stop();
          }}
        />
      )}
    </>
  );
}

/**
 * A new partner gets a new room: the history, the unsent messages, the draft and the socket all
 * start over, so nothing written to or by the old partner can show up or be sent there.
 */
function Chat() {
  const [room, setRoom] = useState(0);
  return (
    <ChatRoom
      key={room}
      partnerChanged={room > 0}
      onMatchChanged={() => {
        signalMatchChanged();
        setRoom((current) => current + 1);
      }}
    />
  );
}

export default Chat;
