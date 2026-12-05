import type { RefObject } from 'react';
import type { ChatMessage } from '../../api/types';
import { formatMessageTime, withDaySeparators } from './chatFormat';

interface Props {
  messages: ChatMessage[];
  isOwn: (message: ChatMessage) => boolean;
  containerRef: RefObject<HTMLDivElement | null>;
  hasMore: boolean;
  loadingOlder: boolean;
  olderError: string;
  onLoadOlder: () => void;
}

/** The scrollable message list: older-messages button, day separators and bubbles. */
export function ChatMessageList({
  messages,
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
          return (
            <div
              key={item.key}
              className={`chat-message ${own ? 'chat-message--own' : 'chat-message--other'}`}
            >
              <div className="chat-message-header">
                <span className="chat-message-sender">{own ? 'Sen' : 'Eşleştiğin Kişi'}</span>
                <span className="chat-message-time">
                  <time dateTime={item.message.createdAt}>{formatMessageTime(item.message.createdAt)}</time>
                </span>
              </div>
              <div className="chat-message-content">{item.message.content}</div>
            </div>
          );
        })
      )}
    </div>
  );
}
