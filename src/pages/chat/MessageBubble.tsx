import type { ChatMessage } from '../../api/types';
import { formatMessageTime } from './chatFormat';
import { MessageMenu } from './MessageMenu';
import type { OutgoingMessage } from './outbox';
import { useLongPress } from './useLongPress';
import type { ReportSelection } from './useReportSelection';

function BubbleContent({ message, own }: { message: ChatMessage; own: boolean }) {
  return (
    <>
      <div className="chat-message-header">
        <span className="chat-message-sender">{own ? 'Sen' : 'Eşleştiğin Kişi'}</span>
        <span className="chat-message-time">
          <time dateTime={message.createdAt}>{formatMessageTime(message.createdAt)}</time>
        </span>
      </div>
      <div className="chat-message-content">{message.content}</div>
    </>
  );
}

/** This user's message, with its state while it is not saved on the server (`unsent`). */
export function OwnMessage({
  message,
  unsent,
  selecting,
  canRetry,
  onRetry,
  onDiscard,
}: {
  message: ChatMessage;
  unsent?: OutgoingMessage;
  /** Picking messages for a report: own ones cannot be picked and are dimmed. */
  selecting: boolean;
  canRetry: boolean;
  onRetry: (item: OutgoingMessage) => void;
  onDiscard: (item: OutgoingMessage) => void;
}) {
  return (
    <div
      className={`chat-message chat-message--own${unsent ? ` is-${unsent.status}` : ''}${selecting ? ' is-unselectable' : ''}`}
    >
      <BubbleContent message={message} own />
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
}

/**
 * The partner's message: holding it (or a right click) opens its menu; while picking messages for
 * a report it is a checkbox.
 */
export function PartnerMessage({
  message,
  selection,
  canReport,
  menuOpen,
  onMenu,
}: {
  message: ChatMessage;
  selection: ReportSelection;
  canReport: boolean;
  menuOpen: boolean;
  onMenu: (open: boolean) => void;
}) {
  const longPress = useLongPress(() => onMenu(true));

  if (selection.ids) {
    const selected = selection.ids.includes(message.id);
    const toggle = () => selection.toggle(message.id);
    return (
      <div
        className={`chat-message chat-message--other is-selectable${selected ? ' is-selected' : ''}`}
        role="checkbox"
        aria-checked={selected}
        aria-disabled={!selected && selection.full}
        tabIndex={0}
        onClick={toggle}
        onKeyDown={(event) => {
          if (event.key !== ' ' && event.key !== 'Enter') return;
          event.preventDefault();
          toggle();
        }}
      >
        <BubbleContent message={message} own={false} />
      </div>
    );
  }

  return (
    <div className="chat-message chat-message--other" {...longPress}>
      <BubbleContent message={message} own={false} />
      {menuOpen && (
        <MessageMenu
          content={message.content}
          onReport={
            canReport
              ? () => {
                  onMenu(false);
                  selection.start(message.id);
                }
              : undefined
          }
          onClose={() => onMenu(false)}
        />
      )}
    </div>
  );
}
