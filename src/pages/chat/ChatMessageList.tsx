import type { Ref } from 'react';
import type { ChatMessage } from '../../api/types';
import { formatMessageTime, withDaySeparators } from './chatFormat';
import type { OutgoingMessage } from './outbox';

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
  containerRef,
  hasMore,
  loadingOlder,
  olderError,
  onLoadOlder,
}: Props) {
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
          const own = isOwn(item.message);
          const unsent = outgoing.find(({ localId }) => localId === item.message.id);
          return (
            <div
              key={item.key}
              className={`chat-message ${own ? 'chat-message--own' : 'chat-message--other'}${unsent ? ` is-${unsent.status}` : ''}`}
            >
              <div className="chat-message-header">
                <span className="chat-message-sender">{own ? 'Sen' : 'Eşleştiğin Kişi'}</span>
                <span className="chat-message-time">
                  <time dateTime={item.message.createdAt}>{formatMessageTime(item.message.createdAt)}</time>
                </span>
              </div>
              <div className="chat-message-content">{item.message.content}</div>
              {unsent?.status === 'sending' && <p className="chat-message-state">Gönderiliyor...</p>}
              {unsent?.status === 'failed' && (
                <div className="chat-message-state">
                  <p role="alert">Gönderilemedi. {unsent.error}</p>
                  <div className="chat-message-actions">
                    <button type="button" onClick={() => onRetry(unsent)} disabled={!canRetry}>
                      Tekrar dene
                    </button>
                    <button type="button" onClick={() => onDiscard(unsent)}>
                      Sil
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
