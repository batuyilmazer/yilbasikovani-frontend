import { useState } from 'react';
import { adminFetch } from '../adminApi';
import { PAGE_SIZE, formatDateTime, usePaged } from '../hooks';
import { REPORT_STATUS_NAMES } from '../labels';
import { ReportReview } from '../ReportReview';
import { Badge, EnumSelect, ListState, Pager, Section, TextField } from '../ui';
import type { MatchReport, Paged, ReportStatus, ReportedMessage } from '../types';

const SCOPES = { CHAT: 'Sohbet', QUESTIONS: 'Keşif soruları' } as const;
type Scope = keyof typeof SCOPES;

const MATCH_ACTIONS = ['SUSPEND'] as const;

/**
 * The chat messages the report is about, as they were when it was sent. Observers see nothing else
 * of the chat; the main admin can open the whole chat from the match.
 */
function ReportedMessages({ messages }: { messages: ReportedMessage[] }) {
  if (messages.length === 0)
    return <p className="admin-muted">Bu rapor bildirilen mesajlar olmadan açılmış.</p>;
  return (
    <div>
      <strong>Bildirilen mesajlar:</strong>
      <ul className="admin-quotes">
        {messages.map((message) => (
          <li key={message.id}>
            <span className="admin-muted admin-nowrap">{formatDateTime(message.createdAt)}</span>
            <span className="admin-pre">{message.content}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** `GET /admin/reports` (reports from a match: chat or questions). Handling one: see ReportReview. */
export function MatchReportsSection() {
  const [status, setStatus] = useState<ReportStatus | ''>('OPEN');
  const [scope, setScope] = useState<Scope | ''>('');
  const [matchId, setMatchId] = useState('');
  const [saved, setSaved] = useState<Record<string, MatchReport>>({});
  const list = usePaged(
    (page) =>
      adminFetch<Paged<MatchReport>>('/reports', {
        query: { status, scope, matchId: matchId.trim() || undefined, page, pageSize: PAGE_SIZE },
      }),
    `${status}|${scope}|${matchId.trim()}`
  );

  return (
    <Section title="Eşleşme raporları">
      <div className="admin-filters">
        <EnumSelect label="Durum" value={status} options={REPORT_STATUS_NAMES} onChange={setStatus} />
        <EnumSelect label="Kapsam" value={scope} options={SCOPES} onChange={setScope} />
        <TextField label="Eşleşme id" value={matchId} onChange={setMatchId} />
      </div>
      <ListState loading={list.loading} error={list.error} empty={!list.items.length} />
      <ul className="admin-list">
        {list.items.map((item) => {
          const report = saved[item.id] ?? item;
          const party = (side?: { firstName: string; lastName: string; user?: { email: string } }) =>
            side ? `${side.firstName} ${side.lastName}${side.user ? ` (${side.user.email})` : ''}` : '—';
          // The reported user is the side of the match that did not report.
          const reported =
            report.match &&
            [report.match.participantA, report.match.participantB].find(
              (side) => side.userId !== report.reporterId
            );
          return (
            <li key={report.id} className="admin-card">
              <div className="admin-card__header">
                <Badge tone={report.status === 'OPEN' ? 'warn' : 'neutral'}>
                  {REPORT_STATUS_NAMES[report.status]}
                </Badge>
                <strong>{SCOPES[report.scope]}</strong>
                <span className="admin-muted">{formatDateTime(report.createdAt)}</span>
              </div>
              <p>
                <strong>Bildiren:</strong> {party(report.reporter)}
              </p>
              <p>
                <strong>Bildirilen:</strong> {party(reported)}
              </p>
              {report.match && (
                <p className="admin-muted">
                  Eşleşme: {party(report.match.participantA)} ↔ {party(report.match.participantB)} ·{' '}
                  {report.matchId}
                </p>
              )}
              <p className="admin-pre">{report.description || '(açıklama yok)'}</p>
              {report.scope === 'CHAT' && <ReportedMessages messages={report.reportedMessages ?? []} />}
              <ReportReview
                path={`/reports/${report.id}`}
                report={report}
                actions={MATCH_ACTIONS}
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
