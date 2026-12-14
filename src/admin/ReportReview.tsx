import { useState } from 'react';
import { adminFetch } from './adminApi';
import { useAction } from './hooks';
import { ReasonAction } from './ReasonAction';
import { REPORT_STATUS_NAMES } from './labels';
import { EnumSelect, Feedback } from './ui';
import type { ReportAction, ReportActionResult, ReportStatus } from './types';

const ACTIONS: Record<ReportAction, { label: string; done: string }> = {
  RESET_NICKNAME: { label: 'Takma adı sıfırla', done: 'Takma ad sıfırlandı.' },
  SUSPEND: { label: 'Askıya al', done: 'Bildirilen kişi askıya alındı.' },
};

/**
 * Handling one report, for the main admin and observers alike (backend #32): `actions` on the
 * reported user (`POST {path}/actions`, which also resolves an open report), and the status and
 * admin note (`PATCH {path}` with what changed).
 */
export function ReportReview<T extends { status: ReportStatus; adminNote: string | null }>({
  path,
  report,
  actions,
  onSaved,
}: {
  path: string;
  report: T;
  /** What can be done to the reported user from this report. */
  actions: readonly ReportAction[];
  onSaved: (report: T) => void;
}) {
  const [status, setStatus] = useState<ReportStatus | ''>(report.status);
  const [note, setNote] = useState(report.adminNote ?? '');
  const action = useAction();
  // The reported user after an action here: an action already done is not offered again.
  const [user, setUser] = useState<ReportActionResult<T>['user'] | null>(null);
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

  const act = async (name: ReportAction, reason: string) => {
    const result = await action.run(
      () =>
        adminFetch<ReportActionResult<T>>(`${path}/actions`, {
          method: 'POST',
          body: { action: name, reason },
        }),
      ({ report: next }) =>
        `${ACTIONS[name].done} Rapor durumu: ${REPORT_STATUS_NAMES[next.status].toLocaleLowerCase('tr')}.`
    );
    if (!result) return;
    setUser(result.user);
    setStatus(result.report.status);
    onSaved(result.report);
  };
  const done: Record<ReportAction, boolean> = {
    RESET_NICKNAME: user !== null && user.nickname === null,
    SUSPEND: user?.isSuspended === true,
  };
  const offered = actions.filter((name) => !done[name]);

  return (
    <>
      {offered.length > 0 && (
        <div className="admin-actions">
          {offered.map((name) => (
            <ReasonAction
              key={name}
              label={ACTIONS[name].label}
              danger={name === 'SUSPEND'}
              busy={action.busy}
              onSubmit={(reason) => void act(name, reason)}
            />
          ))}
        </div>
      )}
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
        <button
          type="submit"
          className="admin-button admin-button--primary"
          disabled={action.busy || !changed}
        >
          Kaydet
        </button>
        <Feedback error={action.error} notice={action.notice} />
      </form>
    </>
  );
}
