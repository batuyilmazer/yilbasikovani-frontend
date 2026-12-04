import { useState } from 'react';
import { DEPARTMENT_LABELS } from '../../api/types';
import { adminFetch } from '../adminApi';
import { PAGE_SIZE, useAction, useLoad, usePaged } from '../hooks';
import { Feedback, JsonView, ListState, Pager, Section } from '../ui';
import type { MatchingPreview, Paged, UnmatchedParticipant } from '../types';

const percent = (value: number) => `${Math.round(value * 100)}%`;

/** `GET /matching/preview`, `POST /matching/run`, `GET /matching/unmatched`, `POST /matches`. */
export function MatchingSection() {
  const preview = useLoad(() => adminFetch<{ preview: MatchingPreview }>('/matching/preview'));
  const run = useAction();
  const manual = useAction();
  const [confirmRun, setConfirmRun] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const unmatched = usePaged(
    (page) =>
      adminFetch<Paged<UnmatchedParticipant>>('/matching/unmatched', {
        query: { page, pageSize: PAGE_SIZE },
      }),
    'unmatched'
  );

  const runMatching = async () => {
    setConfirmRun(false);
    const result = await run.run(
      () =>
        adminFetch<{ result: { pairCount: number; solo: unknown; notified: number } }>('/matching/run', {
          method: 'POST',
        }),
      ({ result }) => `${result.pairCount} çift oluşturuldu, ${result.notified} kişiye mail kuyruğa alındı.`
    );
    if (result) {
      preview.reload();
      unmatched.reload();
    }
  };

  const toggle = (id: string) =>
    setPicked((current) =>
      current.includes(id)
        ? current.filter((x) => x !== id)
        : current.length < 2
          ? [...current, id]
          : [current[1], id]
    );

  const matchPicked = async () => {
    const [participantAId, participantBId] = picked;
    const result = await manual.run(
      () => adminFetch('/matches', { method: 'POST', body: { participantAId, participantBId } }),
      'Eşleşme oluşturuldu.'
    );
    if (result) {
      setPicked([]);
      unmatched.reload();
      preview.reload();
    }
  };

  const p = preview.data?.preview;
  return (
    <>
      <Section
        title="Eşleştirme"
        actions={
          <button type="button" className="admin-button" onClick={preview.reload} disabled={preview.loading}>
            Önizlemeyi yenile
          </button>
        }
      >
        <Feedback error={preview.error} />
        {p && (
          <>
            <dl className="admin-dl">
              <dt>Uygun katılımcı</dt>
              <dd>{p.eligibleCount}</dd>
              <dt>Oluşacak çift</dt>
              <dd>{p.pairCount}</dd>
              <dt>Uyum (ort / min / maks)</dt>
              <dd>
                {p.blend
                  ? `${percent(p.blend.average)} / ${percent(p.blend.min)} / ${percent(p.blend.max)}`
                  : '—'}
              </dd>
              <dt>Tek kalan</dt>
              <dd>{p.solo ? 'Var (ayrıntı JSON’da)' : 'Yok'}</dd>
            </dl>
            <JsonView value={p} />
          </>
        )}
        <p className="admin-muted">
          Eşleştirme eşleşmemiş tüm uygun katılımcıları eşler ve eşleşenlere mail gönderir. Geri alınamaz.
        </p>
        {confirmRun ? (
          <div className="admin-inline-form">
            <span>Emin misin?</span>
            <button
              type="button"
              className="admin-button admin-button--danger"
              disabled={run.busy}
              onClick={() => void runMatching()}
            >
              Evet, eşleştirmeyi çalıştır
            </button>
            <button type="button" className="admin-button" onClick={() => setConfirmRun(false)}>
              Vazgeç
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled={run.busy}
            onClick={() => setConfirmRun(true)}
          >
            Eşleştirmeyi çalıştır
          </button>
        )}
        <Feedback error={run.error} notice={run.notice} />
      </Section>

      <Section title="Eşleşmemiş uygun katılımcılar">
        <p className="admin-muted">İki kişi seçip elle eşleştirebilirsin.</p>
        <ListState loading={unmatched.loading} error={unmatched.error} empty={!unmatched.items.length} />
        {unmatched.items.length > 0 && (
          <table className="admin-table">
            <thead>
              <tr>
                <th aria-label="Seç" />
                <th>Ad</th>
                <th>E-posta</th>
                <th>Bölüm</th>
                <th>İmza</th>
              </tr>
            </thead>
            <tbody>
              {unmatched.items.map((participant) => (
                <tr
                  key={participant.userId}
                  className={picked.includes(participant.userId) ? 'is-selected' : ''}
                >
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`${participant.firstName} ${participant.lastName} seç`}
                      checked={picked.includes(participant.userId)}
                      onChange={() => toggle(participant.userId)}
                    />
                  </td>
                  <td>
                    {participant.firstName} {participant.lastName}
                  </td>
                  <td>{participant.user.email}</td>
                  <td>{DEPARTMENT_LABELS[participant.department] ?? participant.department}</td>
                  <td className="admin-mono">{participant.matchSignature ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager pagination={unmatched.pagination} page={unmatched.page} onPage={unmatched.setPage} />
        <button
          type="button"
          className="admin-button admin-button--primary"
          disabled={picked.length !== 2 || manual.busy}
          onClick={() => void matchPicked()}
        >
          Seçilen ikisini eşleştir ({picked.length}/2)
        </button>
        <Feedback error={manual.error} notice={manual.notice} />
      </Section>
    </>
  );
}
