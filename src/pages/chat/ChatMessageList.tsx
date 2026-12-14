import { useState, type Ref } from 'react';
import type { ChatMessage } from '../../api/types';
import { withDaySeparators } from './chatFormat';
import { OwnMessage, PartnerMessage } from './MessageBubble';
import type { OutgoingMessage } from './outbox';
import type { ReportSelection } from './useReportSelection';

interface Props {
  /** Saved and outgoing messages, in the order to show. */
  messages: ChatMessage[];
  /** The ones in `messages` that are still on their way or failed, by `localId`. */
  outgoing: readonly OutgoingMessage[];
  /** False while disconnected: a failed message cannot be sent again yet. */
  canRetry: boolean;
  onRetry: (item: OutgoingMessage) => void;
  onDiscard: (item: OutgoingMessage) => void;
  isOwn: (message: ChatMessage) => boolean;
  selection: ReportSelection;
  canReport: boolean;
  containerRef: Ref<HTMLDivElement>;
  hasMore: boolean;
  loadingOlder: boolean;
  olderError: string;
  onLoadOlder: () => void;
}

/** The scrollable message list: older-messages button, day separators and bubbles. */
export function ChatMessageList({
  messages,
  outgoing,
  canRetry,
  onRetry,
  onDiscard,
  isOwn,
  selection,
  canReport,
  containerRef,
  hasMore,
  loadingOlder,
  olderError,
  onLoadOlder,
}: Props) {
  // The partner message whose menu (report, copy) is open.
  const [menuFor, setMenuFor] = useState<string | null>(null);

  return (
    <div className="chat-messages" ref={containerRef} role="log" aria-live="polite" aria-label="Mesajlar">
      {hasMore && (
        <button type="button" className="chat-load-older" onClick={onLoadOlder} disabled={loadingOlder}>
          {loadingOlder ? 'Yükleniyor...' : 'Daha eski mesajlar'}
        </button>
      )}
      {olderError && (
        <p className="chat-inline-error" role="alert">
          {olderError}
        </p>
      )}
      {messages.length === 0 ? (
        <div className="chat-empty">Henüz mesaj yok. İlk mesajı sen gönder!</div>
      ) : (
        withDaySeparators(messages).map((item) => {
          if (item.kind === 'day') {
            return (
              <div key={item.key} className="chat-day-separator">
                <span>{item.label}</span>
              </div>
            );
          }
          const { message } = item;
          return isOwn(message) ? (
            <OwnMessage
              key={item.key}
              message={message}
              unsent={outgoing.find(({ localId }) => localId === message.id)}
              selecting={selection.ids !== null}
              canRetry={canRetry}
              onRetry={onRetry}
              onDiscard={onDiscard}
            />
          ) : (
            <PartnerMessage
              key={item.key}
              message={message}
              selection={selection}
              canReport={canReport}
              menuOpen={menuFor === message.id}
              onMenu={(open) =>
                setMenuFor((current) => (open ? message.id : current === message.id ? null : current))
              }
            />
          );
        })
      )}
    </div>
  );
}
