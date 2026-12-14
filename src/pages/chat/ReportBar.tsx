import { MAX_REPORTED_MESSAGES } from '../../reports/matchReports';
import type { ReportSelection } from './useReportSelection';

/** Takes the place of the message input while messages are picked for a report. */
export function ReportBar({ selection, onReport }: { selection: ReportSelection; onReport: () => void }) {
  const count = selection.ids?.length ?? 0;
  return (
    <div className="chat-report-bar">
      <p className={`chat-report-bar__text${selection.overLimit ? ' is-warning' : ''}`} role="status">
        {selection.overLimit
          ? `En fazla ${MAX_REPORTED_MESSAGES} mesaj bildirebilirsin.`
          : count === 0
            ? 'Bildirmek istediğin mesajlara dokun.'
            : `${count} mesaj seçildi.`}
      </p>
      <div className="chat-report-bar__buttons">
        <button type="button" className="chat-pill-button" onClick={selection.stop}>
          Vazgeç
        </button>
        <button
          type="button"
          className="chat-pill-button chat-pill-button--danger"
          onClick={onReport}
          disabled={count === 0}
        >
          Bildir ({count})
        </button>
      </div>
    </div>
  );
}
