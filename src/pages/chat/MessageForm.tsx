import { useRef } from 'react';
import { MAX_MESSAGE_LENGTH } from './chatText';
import { useAutosizeTextarea } from './useAutosizeTextarea';

/** The message input. Enter sends, Shift+Enter starts a new line. */
export function MessageForm({
  draft,
  onDraft,
  connected,
  onSend,
}: {
  draft: string;
  onDraft: (text: string) => void;
  connected: boolean;
  /** Gets the trimmed text. */
  onSend: (content: string) => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sendButtonRef = useRef<HTMLButtonElement>(null);
  useAutosizeTextarea(textareaRef, sendButtonRef, draft);

  const trimmed = draft.trim();
  const canSend = connected && trimmed.length > 0 && trimmed.length <= MAX_MESSAGE_LENGTH;
  const send = () => {
    if (canSend) onSend(trimmed);
  };

  return (
    <form
      className="chat-input-form"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <div className="chat-input-wrapper">
        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(event) => onDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              send();
            }
          }}
          placeholder="Mesajını yaz..."
          aria-label="Mesajın"
          maxLength={MAX_MESSAGE_LENGTH}
          disabled={!connected}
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
  );
}
