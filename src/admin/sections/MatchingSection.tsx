import { useState } from 'react';
import { DEPARTMENT_LABELS } from '../../api/types';
import { adminFetch } from '../adminApi';
import { PAGE_SIZE, useAction, useLoad, usePaged } from '../hooks';
import { formatScore, hobbyList } from '../matchingFormat';
import { Feedback, JsonView, ListState, Pager, Section, TextField } from '../ui';
import type {
  MatchingPreview,
  MatchingResetResult,
  MatchingRunResult,
  Paged,
  SoloParticipant,
  UnmatchedParticipant,
} from '../types';

/** Must match the backend's RESET_CONFIRMATION_TEXT (matching.service.ts). */
const RESET_CONFIRMATION_TEXT = 'Eşleşmeleri sil';

const soloText = (solo: SoloParticipant | null) =>
  solo ? `${solo.firstName} ${solo.lastName} (${solo.email})` : 'Yok';

/** `POST /matching/reset`: deletes every match before the reveal so matching can run again. */
function ResetMatching({ onReset }: { onReset: () => void }) {
  const [confirmation, setConfirmation] = useState('');
  const action = useAction();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await action.run(
      () =>
        adminFetch<{ result: MatchingResetResult }>('/matching/reset', {
          method: 'POST',
          body: { confirmation },
        }),
      ({ result }) => `${result.deletedMatches} eşleşme silindi. Eşleştirme yeniden çalıştırılabilir.`
    );
    if (result) {
      setConfirmation('');
      onReset();
    }
  };

  return (
    <form className="admin-form" onSubmit={(event) => void submit(event)}>
      <p className="admin-muted">
        Yalnızca eşleşmeler açıklanmadan önce (kayıt kapandı fazında) çalışır: tüm eşleşmeler silinir, sonra
        eşleştirme yeniden çalıştırılabilir.
      </p>
      <TextField
        label={`Onaylamak için "${RESET_CONFIRMATION_TEXT}" yaz`}
        value={confirmation}
        onChange={setConfirmation}
        autoComplete="off"
      />
      <Feedback error={action.error} notice={action.notice} />
      <div>
        <button
          type="submit"
          className="admin-button admin-button--danger"
          disabled={action.busy || confirmation.trim() !== RESET_CONFIRMATION_TEXT}
        >
          Eşleşmeleri sil
        </button>
      </div>
    </form>
  );
}

/**
 * `GET /matching/preview`, `POST /matching/run`, `POST /matching/reset`, `GET /matching/unmatched`,
 * `POST /matches`.
 */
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
        adminFetch<{ result: MatchingRunResult }>('/matching/run', {
          method: 'POST',
        }),
      ({ result }) =>
        `${result.pairCount} çift oluşturuldu, ${result.notified} kişiye mail kuyruğa alındı (seed ${result.seed}).` +
        (result.solo ? ` Tek kalan: ${soloText(result.solo)}.` : '')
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
              <dt>Uyum puanı (ort / min / maks)</dt>
              <dd>
                {p.score
                  ? `${formatScore(p.score.average)} / ${formatScore(p.score.min)} / ${formatScore(p.score.max)}`
                  : '—'}
              </dd>
              <dt>Düşük puanlı çift</dt>
              <dd>{p.lowScorePairs}</dd>
              <dt>Ortak hobisi olmayan çift</dt>
              <dd>{p.zeroCommonHobbyPairs}</dd>
              <dt>Tek kalan</dt>
              <dd>{soloText(p.solo)}</dd>
              {p.suggestedPair && (
                <>
                  <dt>Tek kalan için önerilen ikili</dt>
                  <dd className="admin-mono">
                    {p.suggestedPair.participantAId} + {p.suggestedPair.participantBId} (
                    {formatScore(p.suggestedPair.score)})
                  </dd>
                </>
              )}
            </dl>
            <p className="admin-muted">
              Puan yüzde değil: 10 × ortak hobi + 6 × etiket benzerliği + 3 × aynı cevaplar.
            </p>
            <JsonView value={p} />
          </>
        )}
        <p className="admin-muted">
          Eşleştirme tüm uygun katılımcıları eşler ve eşleşenlere mail gönderir. Eşleşmeler açıklanmadan önce
          aşağıdan sıfırlanabilir, ama giden mailler geri alınamaz.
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

      <Section title="Eşleştirmeyi sıfırla">
        <ResetMatching
          onReset={() => {
            preview.reload();
            unmatched.reload();
          }}
        />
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
                <th>Hobiler</th>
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
                  <td>{hobbyList(participant.interests)}</td>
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
