import { useState } from 'react';
import { adminFetch } from '../adminApi';
import { PAGE_SIZE, formatDateTime, usePaged } from '../hooks';
import {
  CONTENT_TARGET_FILTERS,
  CONTENT_TARGET_NAMES,
  REPORT_REASON_NAMES,
  REPORT_STATUS_NAMES,
} from '../labels';
import { ReportReview } from '../ReportReview';
import { useCanWrite } from '../role';
import { Badge, EnumSelect, JsonView, ListState, Pager, Section, TextField } from '../ui';
import type { ContentReport, Paged, ReportStatus } from '../types';

type Target = keyof typeof CONTENT_TARGET_NAMES;

/** The nickname at the time of the report (it may have changed since), when the report is about one. */
function reportedNickname(context: unknown): string | null {
  if (!context || typeof context !== 'object') return null;
  const { nickname, opponentNickname } = context as { nickname?: unknown; opponentNickname?: unknown };
  const name = nickname ?? opponentNickname;
  return typeof name === 'string' && name ? name : null;
}

/**
 * `GET /admin/content-reports` (nicknames, games), `PATCH /admin/content-reports/:id`.
 * Acting on a report (resetting a nickname, suspending) is done from the user's page.
 */
export function ContentReportsSection({ onOpenUser }: { onOpenUser: (userId: string) => void }) {
  const canWrite = useCanWrite();
  const [status, setStatus] = useState<ReportStatus | ''>('OPEN');
  const [targetType, setTargetType] = useState('');
  const [targetUserId, setTargetUserId] = useState('');
  const [saved, setSaved] = useState<Record<string, ContentReport>>({});
  const list = usePaged(
    (page) =>
      adminFetch<Paged<ContentReport>>('/content-reports', {
        query: {
          status,
          targetType,
          targetUserId: targetUserId.trim() || undefined,
          page,
          pageSize: PAGE_SIZE,
        },
      }),
    `${status}|${targetType}|${targetUserId.trim()}`
  );

  return (
    <Section title="İçerik raporları">
      <div className="admin-filters">
        <EnumSelect label="Durum" value={status} options={REPORT_STATUS_NAMES} onChange={setStatus} />
        <EnumSelect
          label="Tür"
          value={targetType}
          options={CONTENT_TARGET_FILTERS}
          onChange={setTargetType}
        />
        <TextField label="Bildirilen kullanıcı id" value={targetUserId} onChange={setTargetUserId} />
      </div>
      <ListState loading={list.loading} error={list.error} empty={!list.items.length} />
      <ul className="admin-list">
        {list.items.map((item) => {
          const report = saved[item.id] ?? item;
          const nickname = reportedNickname(report.context);
          return (
            <li key={report.id} className="admin-card">
              <div className="admin-card__header">
                <Badge tone={report.status === 'OPEN' ? 'warn' : 'neutral'}>
                  {REPORT_STATUS_NAMES[report.status]}
                </Badge>
                <strong>{CONTENT_TARGET_NAMES[report.targetType as Target] ?? report.targetType}</strong>
                <span>· {REPORT_REASON_NAMES[report.reason] ?? report.reason}</span>
                <span className="admin-muted">{formatDateTime(report.createdAt)}</span>
              </div>
              <p className="admin-muted">
                Hedef: <span className="admin-mono">{report.targetId}</span>
                {/* Observers do not get user details, so the links to them are the main admin's. */}
                {canWrite && report.targetUserId && (
                  <>
                    {' · '}
                    <button
                      type="button"
                      className="admin-link"
                      onClick={() => onOpenUser(report.targetUserId!)}
                    >
                      bildirilen kullanıcıyı aç
                    </button>
                  </>
                )}
                {canWrite && (
                  <>
                    {' · '}
                    <button
                      type="button"
                      className="admin-link"
                      onClick={() => onOpenUser(report.reporterUserId)}
                    >
                      bildireni aç
                    </button>
                  </>
                )}
              </p>
              {nickname && (
                <p>
                  Rapor anındaki takma ad: <strong>{nickname}</strong>
                </p>
              )}
              <p className="admin-pre">{report.description || '(açıklama yok)'}</p>
              {report.context !== null && report.context !== undefined && (
                <JsonView value={report.context} label="Bağlam" />
              )}
              <ReportReview
                path={`/content-reports/${report.id}`}
                report={report}
                onSaved={(next) => setSaved((current) => ({ ...current, [next.id]: { ...report, ...next } }))}
              />
            </li>
          );
        })}
      </ul>
      <Pager pagination={list.pagination} page={list.page} onPage={list.setPage} />
    </Section>
  );
}
