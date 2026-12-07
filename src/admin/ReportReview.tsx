import { useState } from 'react';
import { adminFetch } from './adminApi';
import { useAction } from './hooks';
import { useCanWrite } from './role';
import { REPORT_STATUS_NAMES } from './labels';
import { EnumSelect, Feedback } from './ui';
import type { ReportStatus } from './types';

/** Status + admin note for one report; `PATCH {path}` with what changed. */
export function ReportReview<T extends { status: ReportStatus; adminNote: string | null }>({
  path,
  report,
  onSaved,
}: {
  path: string;
  report: T;
  onSaved: (report: T) => void;
}) {
  const [status, setStatus] = useState<ReportStatus | ''>(report.status);
  const [note, setNote] = useState(report.adminNote ?? '');
  const action = useAction();
  const canWrite = useCanWrite();
  const changed = status !== report.status || note.trim() !== (report.adminNote ?? '');

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const body: { status?: ReportStatus; adminNote?: string } = {};
    if (status && status !== report.status) body.status = status;
    if (note.trim() !== (report.adminNote ?? '')) body.adminNote = note.trim();
    const result = await action.run(
      () => adminFetch<{ report: T }>(path, { method: 'PATCH', body }),
      'Kaydedildi.'
    );
    if (result) onSaved(result.report);
  };

  if (!canWrite)
    return (
      <p className="admin-muted">
        Durum: {REPORT_STATUS_NAMES[report.status]} · Admin notu: {report.adminNote || '—'}
      </p>
    );

  return (
    <form className="admin-inline-form admin-inline-form--wrap" onSubmit={(event) => void save(event)}>
      <EnumSelect
        label="Durum"
        value={status}
        options={REPORT_STATUS_NAMES}
        onChange={setStatus}
        any={null}
      />
      <label className="admin-field admin-field--grow">
        <span>Admin notu</span>
        <input value={note} maxLength={2000} onChange={(event) => setNote(event.target.value)} />
      </label>
      <button type="submit" className="admin-button admin-button--primary" disabled={action.busy || !changed}>
        Kaydet
      </button>
      <Feedback error={action.error} notice={action.notice} />
    </form>
  );
}
