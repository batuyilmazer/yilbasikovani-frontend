import { useId, useState } from 'react';
import type { ChatMessage } from '../../api/types';
import { Modal } from '../../components/ui/Modal';
import { SolidButton } from '../../components/ui/SolidButton';
import { describeChatReportError, sendChatReport } from '../../reports/matchReports';
import { REPORT_DESCRIPTION_MAX } from '../../reports/reports';
import { formatMessageTime } from './chatFormat';
import '../../reports/Report.css';

/** The picked messages, an optional description, and sending the report. Mount it only while open. */
export function ChatReportDialog({
  messages,
  onClose,
}: {
  messages: ChatMessage[];
  /** `sent` is true once the report has been accepted. */
  onClose: (sent: boolean) => void;
}) {
  const [description, setDescription] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const descriptionId = useId();
  const counterId = useId();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSending(true);
    setError('');
    try {
      await sendChatReport(
        messages.map((message) => message.id),
        description
      );
      setSent(true);
    } catch (err) {
      setError(describeChatReportError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal isOpen onClose={() => onClose(sent)} title="Mesaj bildir" tone="gold" showClose={!sending}>
      {sent ? (
        <div className="report-dialog__done" role="status">
          <p>Bildirimin alındı, teşekkürler. Organizatörler inceleyecek.</p>
          <SolidButton variant="primary" block onClick={() => onClose(true)}>
            Tamam
          </SolidButton>
        </div>
      ) : (
        <form className="report-dialog" onSubmit={(event) => void submit(event)} noValidate>
          <p className="report-dialog__hint">
            Seçtiğin mesajlar organizatörlere iletilir. Bildirimin karşı tarafa gösterilmez.
          </p>
          <ul className="chat-report-preview" aria-label="Bildirilen mesajlar">
            {messages.map((message) => (
              <li key={message.id}>
                <span className="chat-report-preview__text">{message.content}</span>
                <time dateTime={message.createdAt}>{formatMessageTime(message.createdAt)}</time>
              </li>
            ))}
          </ul>

          <label htmlFor={descriptionId} className="report-dialog__label">
            Açıklama (isteğe bağlı)
          </label>
          <textarea
            id={descriptionId}
            className="report-dialog__textarea"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={REPORT_DESCRIPTION_MAX}
            rows={3}
            aria-describedby={counterId}
            placeholder="Ne oldu? Kısaca anlat."
          />
          <p id={counterId} className="report-dialog__hint report-dialog__counter">
            {description.length}/{REPORT_DESCRIPTION_MAX}
          </p>

          {error && (
            <p className="report-dialog__error" role="alert">
              {error}
            </p>
          )}

          <SolidButton type="submit" variant="danger" block disabled={sending}>
            {sending ? 'Gönderiliyor...' : 'Gönder'}
          </SolidButton>
        </form>
      )}
    </Modal>
  );
}
