import { useId, useState } from 'react';
import { Modal } from '../components/ui/Modal';
import { SolidButton } from '../components/ui/SolidButton';
import {
  REPORT_DESCRIPTION_MAX,
  REPORT_REASONS_FOR,
  REPORT_REASON_LABELS,
  describeReportError,
  sendReport,
  type ReportReason,
  type ReportTargetType,
} from './reports';
import './Report.css';

interface ReportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: ReportTargetType;
  targetId: string;
  /** Who or what is reported, for the heading (e.g. "kartanesi"). */
  subject?: string;
  context?: unknown;
  /** Called once the report has been accepted. */
  onReported?: () => void;
}

/** Reason + optional description, sent to `POST /reports`. Mount it only while open so it starts empty. */
export function ReportDialog({
  isOpen,
  onClose,
  targetType,
  targetId,
  subject,
  context,
  onReported,
}: ReportDialogProps) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [description, setDescription] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const groupId = useId();
  const descriptionId = useId();
  const counterId = useId();

  const needsDescription = reason === 'OTHER' && !description.trim();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reason || needsDescription) return;
    setSending(true);
    setError('');
    try {
      await sendReport({ targetType, targetId, reason, description, context });
      setSent(true);
      onReported?.();
    } catch (err) {
      setError(describeReportError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Bildir" tone="gold" showClose={!sending}>
      {sent ? (
        <div className="report-dialog__done" role="status">
          <p>Bildirimin alındı, teşekkürler. Organizatörler inceleyecek.</p>
          <SolidButton variant="primary" block onClick={onClose}>
            Tamam
          </SolidButton>
        </div>
      ) : (
        <form className="report-dialog" onSubmit={(event) => void submit(event)} noValidate>
          {subject && (
            <p className="report-dialog__subject">
              Bildirilen: <strong>{subject}</strong>
            </p>
          )}
          <fieldset className="report-dialog__reasons" aria-describedby={groupId}>
            <legend className="report-dialog__label">Neden bildiriyorsun?</legend>
            <p id={groupId} className="report-dialog__hint">
              Bildirimin karşı tarafa gösterilmez.
            </p>
            {REPORT_REASONS_FOR[targetType].map((option) => (
              <label
                key={option}
                className={`report-dialog__reason${reason === option ? ' is-selected' : ''}`}
              >
                <input
                  type="radio"
                  name="report-reason"
                  value={option}
                  checked={reason === option}
                  onChange={() => {
                    setReason(option);
                    setError('');
                  }}
                />
                <span>{REPORT_REASON_LABELS[option]}</span>
              </label>
            ))}
          </fieldset>

          <label htmlFor={descriptionId} className="report-dialog__label">
            Açıklama {reason === 'OTHER' ? '' : '(isteğe bağlı)'}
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

          <SolidButton type="submit" variant="danger" block disabled={!reason || needsDescription || sending}>
            {sending ? 'Gönderiliyor...' : 'Bildir'}
          </SolidButton>
        </form>
      )}
    </Modal>
  );
}
