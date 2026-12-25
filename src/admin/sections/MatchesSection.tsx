import { useState } from 'react';
import { adminFetch, segment } from '../adminApi';
import { PAGE_SIZE, formatDateTime, useLoad, usePaged } from '../hooks';
import { formatScore } from '../matchingFormat';
import { useCanWrite } from '../role';
import { JsonView, ListState, Pager, ScoreBadge, Section, TextField } from '../ui';
import type { AdminMatch, AdminMessage, Paged, ScoredMatch } from '../types';

type Side = { userId: string; firstName: string; lastName: string; user?: { email: string } };
const name = (side: Side) => `${side.firstName} ${side.lastName}`;

function Messages({ match }: { match: AdminMatch }) {
  const list = usePaged(
    (page) =>
      adminFetch<Paged<AdminMessage>>(`/matches/${segment(match.id)}/messages`, {
        query: { page, pageSize: 50 },
      }),
    match.id
  );
  const who = (senderId: string) =>
    senderId === match.participantAId ? name(match.participantA) : name(match.participantB);
  return (
    <>
      <h4 className="admin-subtitle">Mesajlar</h4>
      <ListState loading={list.loading} error={list.error} empty={!list.items.length} />
      <ol className="admin-messages">
        {list.items.map((message) => (
          <li key={message.id}>
            <span className="admin-muted">
              {who(message.senderId)} · {formatDateTime(message.createdAt)}
            </span>
            <p>{message.content}</p>
          </li>
        ))}
      </ol>
      <Pager pagination={list.pagination} page={list.page} onPage={list.setPage} />
    </>
  );
}

/**
 * The match record as an observer sees it: without its message count (nothing about the pair's
 * messages) and without the preset flag (the match locks are the main admin's).
 */
const forObserver = ({ _count, ...match }: AdminMatch) => ({
  ...match,
  preset: undefined,
  ...(_count && { _count: { reports: _count.reports } }),
});

function MatchDetail({ id }: { id: string }) {
  const canWrite = useCanWrite();
  const { data, loading, error } = useLoad(
    () => adminFetch<{ match: AdminMatch }>(`/matches/${segment(id)}`),
    id
  );
  if (loading && !data) return <p className="admin-muted">Yükleniyor...</p>;
  if (error) return <p className="admin-error">{error}</p>;
  if (!data) return null;
  const { match } = data;
  return (
    <div className="admin-detail">
      <h3 className="admin-subtitle">
        {name(match.participantA)} ↔ {name(match.participantB)}
      </h3>
      <dl className="admin-dl">
        <dt>Uyum puanı</dt>
        <dd>{formatScore(match.score)}</dd>
        {match.endedAt && (
          <>
            <dt>Kapandı</dt>
            <dd>{formatDateTime(match.endedAt)}</dd>
          </>
        )}
      </dl>
      <JsonView value={canWrite ? match : forObserver(match)} label="Eşleşme kaydı (cevaplar, raporlar)" />
      {canWrite && <Messages match={match} />}
    </div>
  );
}

/**
 * `GET /matches` (filter by participant; running ones, or closed ones with `ended=true`), `GET /matches-with-score`, `GET /matches/:id` and its
 * messages. Observers get neither the messages nor their count.
 */
export function MatchesSection() {
  const canWrite = useCanWrite();
  const [byScore, setByScore] = useState(false);
  const [lowOnly, setLowOnly] = useState(false);
  const [ended, setEnded] = useState(false);
  const [participant, setParticipant] = useState('');
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const plain = usePaged(
    (page) =>
      adminFetch<Paged<AdminMatch>>('/matches', {
        query: {
          participantId: filter || undefined,
          ended: ended ? 'true' : undefined,
          page,
          pageSize: PAGE_SIZE,
        },
      }),
    `plain:${filter}:${ended}`
  );
  const scored = usePaged(
    (page) =>
      adminFetch<Paged<ScoredMatch>>('/matches-with-score', {
        query: { lowScore: lowOnly ? 'true' : undefined, page, pageSize: PAGE_SIZE },
      }),
    `score:${byScore}:${lowOnly}`
  );
  const list = byScore ? scored : plain;

  return (
    <Section title="Eşleşmeler">
      <div className="admin-filters">
        <label className="admin-check">
          <input type="checkbox" checked={byScore} onChange={(event) => setByScore(event.target.checked)} />
          Uyum puanına göre sırala
        </label>
        {byScore && (
          <label className="admin-check">
            <input type="checkbox" checked={lowOnly} onChange={(event) => setLowOnly(event.target.checked)} />
            Yalnızca düşük puanlılar
          </label>
        )}
        {!byScore && (
          <label className="admin-check">
            <input
              type="checkbox"
              checked={ended}
              onChange={(event) => {
                setEnded(event.target.checked);
                setSelected(null);
              }}
            />
            Kapanmış eşleşmeler (yeniden eşleştirilenler)
          </label>
        )}
        {!byScore && (
          <form
            className="admin-inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              setFilter(participant.trim());
            }}
          >
            <TextField label="Katılımcı (kullanıcı id)" value={participant} onChange={setParticipant} />
            <button type="submit" className="admin-button">
              Filtrele
            </button>
          </form>
        )}
      </div>
      <div className="admin-split">
        <div>
          <ListState loading={list.loading} error={list.error} empty={!list.items.length} />
          {list.items.length > 0 && (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>A</th>
                  <th>B</th>
                  <th>{byScore ? 'Uyum puanı' : canWrite ? 'Mesaj / rapor' : 'Rapor'}</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((match: AdminMatch | ScoredMatch) => (
                  <tr
                    key={match.id}
                    className={selected === match.id ? 'is-selected' : ''}
                    onClick={() => setSelected(match.id)}
                  >
                    <td>
                      <button type="button" className="admin-link" onClick={() => setSelected(match.id)}>
                        {name(match.participantA)}
                      </button>
                      {match.participantA.user && (
                        <div className="admin-muted">{match.participantA.user.email}</div>
                      )}
                      {'endedAt' in match && match.endedAt && (
                        <div className="admin-muted">Kapandı: {formatDateTime(match.endedAt)}</div>
                      )}
                    </td>
                    <td>
                      {name(match.participantB)}
                      {match.participantB.user && (
                        <div className="admin-muted">{match.participantB.user.email}</div>
                      )}
                    </td>
                    <td>
                      {'lowScore' in match ? (
                        <>
                          {formatScore(match.score)}{' '}
                          <ScoreBadge lowScore={match.lowScore} preset={match.preset} />
                        </>
                      ) : canWrite ? (
                        `${match._count?.messages ?? 0} / ${match._count?.reports ?? 0}`
                      ) : (
                        (match._count?.reports ?? 0)
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pager pagination={list.pagination} page={list.page} onPage={list.setPage} />
        </div>
        {selected && <MatchDetail key={selected} id={selected} />}
      </div>
    </Section>
  );
}
