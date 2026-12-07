import { useState } from 'react';
import { hasErrorCode } from '../../api/errorMessages';
import { DEPARTMENT_LABELS } from '../../api/types';
import { useAppStatus } from '../../status/useAppStatus';
import { adminFetch } from '../adminApi';
import { PAGE_SIZE, formatDateTime, useAction, useLoad, usePaged } from '../hooks';
import { formatScore, hobbyList } from '../matchingFormat';
import { useAdminRole, useCanWrite } from '../role';
import { Feedback, JsonView, ListState, Pager, ScoreBadge, Section, TextField, WriteOnly } from '../ui';
import { MatchingPresets } from './MatchingPresets';
import type {
  MatchingPreview,
  MatchingResetResult,
  MatchingRunResult,
  Paged,
  PreviewPair,
  SoloParticipant,
  StoredPreview,
  UnmatchedParticipant,
} from '../types';

/** Must match the backend's RESET_CONFIRMATION_TEXT (matching.service.ts). */
const RESET_CONFIRMATION_TEXT = 'Eşleşmeleri sil';

const soloText = (solo: SoloParticipant | null) =>
  solo ? `${solo.firstName} ${solo.lastName} (${solo.email})` : 'Yok';

/** "N kayıt atlandı" when a preset could not be used (one side not eligible). */
const skippedText = (skipped: string[] | undefined) =>
  skipped?.length ? `${skipped.length} önceden belirlenen kayıt atlandı: taraflardan biri uygun değil.` : '';

/** A stored preview without the preset pairs (K-026): observers do not see the match locks. */
const withoutPresets = (preview: StoredPreview): StoredPreview => ({
  ...preview,
  presetPairCount: undefined,
  skippedPresetIds: undefined,
  pairs: preview.pairs?.map((pair) => ({ ...pair, preset: undefined })),
});

const sideName = (side: PreviewPair['participantA']) =>
  side.firstName || side.lastName ? `${side.firstName ?? ''} ${side.lastName ?? ''}`.trim() : side.userId;

/** The summary both a fresh and a stored preview carry. */
function PreviewSummary({ preview }: { preview: MatchingPreview }) {
  return (
    <dl className="admin-dl">
      <dt>Uygun katılımcı</dt>
      <dd>{preview.eligibleCount}</dd>
      <dt>Oluşacak çift</dt>
      <dd>
        {preview.pairCount}
        {!!preview.presetPairCount && ` (${preview.presetPairCount} önceden belirlenen)`}
      </dd>
      <dt>Uyum puanı (ort / min / maks)</dt>
      <dd>
        {preview.score
          ? `${formatScore(preview.score.average)} / ${formatScore(preview.score.min)} / ${formatScore(preview.score.max)}`
          : '—'}
      </dd>
      <dt>Düşük puanlı çift</dt>
      <dd>
        {preview.lowScorePairs}
        {!!preview.presetPairCount && ' (önceden belirlenenler dahil)'}
      </dd>
      <dt>Ortak hobisi olmayan çift</dt>
      <dd>{preview.zeroCommonHobbyPairs}</dd>
      <dt>Tek kalan</dt>
      <dd>{soloText(preview.solo)}</dd>
      {preview.suggestedPair && (
        <>
          <dt>Tek kalan için önerilen ikili</dt>
          <dd className="admin-mono">
            {preview.suggestedPair.participantAId} + {preview.suggestedPair.participantBId} (
            {formatScore(preview.suggestedPair.score)})
          </dd>
        </>
      )}
    </dl>
  );
}

function PreviewPairs({ pairs }: { pairs: PreviewPair[] }) {
  if (!pairs.length) return null;
  return (
    <details className="admin-json" open={pairs.length <= 30}>
      <summary>Çiftler ({pairs.length}, puana göre)</summary>
      <table className="admin-table">
        <thead>
          <tr>
            <th>Kişi A</th>
            <th>Kişi B</th>
            <th>Puan</th>
            <th>Ortak hobi</th>
          </tr>
        </thead>
        <tbody>
          {pairs.map((pair) => (
            <tr key={`${pair.participantA.userId}|${pair.participantB.userId}`}>
              <td>{sideName(pair.participantA)}</td>
              <td>{sideName(pair.participantB)}</td>
              <td className="admin-nowrap">
                {formatScore(pair.score)} <ScoreBadge lowScore={pair.lowScore} preset={pair.preset} />
              </td>
              <td title={hobbyList(pair.commonHobbies)}>{pair.commonHobbies.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/**
 * `GET /matching/preview/latest` on open (no recomputing), `GET /matching/preview` on request.
 * Observers may run it too: it is a GET and writes no matches. They see it without the presets.
 */
function Preview() {
  const canWrite = useCanWrite();
  const latest = useLoad(() =>
    adminFetch<{ preview: StoredPreview }>('/matching/preview/latest').catch((error: unknown) => {
      if (hasErrorCode(error, 'PREVIEW_NOT_FOUND')) return { preview: null };
      throw error;
    })
  );
  const run = useAction();
  const loaded = latest.data?.preview;
  const stored = loaded && !canWrite ? withoutPresets(loaded) : loaded;

  const runPreview = async () => {
    const result = await run.run(() => adminFetch<{ preview: MatchingPreview }>('/matching/preview'));
    if (result) latest.reload();
  };

  return (
    <Section
      title="Eşleştirme önizlemesi"
      actions={
        <button
          type="button"
          className="admin-button admin-button--primary"
          onClick={() => void runPreview()}
          disabled={run.busy}
        >
          {run.busy ? 'Önizleme çalışıyor...' : 'Önizleme çalıştır'}
        </button>
      }
    >
      <p className="admin-muted">
        Önizleme algoritmayı baştan çalıştırır; kalabalık havuzda sunucuyu birkaç saniye yavaşlatabilir. Sonuç
        kaydedilir ama gerçek eşleşme oluşturmaz.
      </p>
      <Feedback error={run.error || latest.error} />
      {latest.loading && latest.data === null && <p className="admin-muted">Yükleniyor...</p>}
      {latest.data && !stored && <p className="admin-muted">Henüz önizleme yok.</p>}
      {stored && (
        <>
          <p>
            Son önizleme: <strong>{formatDateTime(stored.createdAt)}</strong> · {stored.createdBy}
          </p>
          {skippedText(stored.skippedPresetIds) && (
            <p className="admin-notice" role="status">
              {skippedText(stored.skippedPresetIds)}
            </p>
          )}
          <PreviewSummary preview={stored} />
          <p className="admin-muted">
            Puan yüzde değil: 10 × ortak hobi + 6 × etiket benzerliği + 3 × aynı cevaplar.
          </p>
          <PreviewPairs pairs={stored.pairs ?? []} />
          <JsonView value={stored} />
        </>
      )}
    </Section>
  );
}

/** `POST /matching/run`: pairs everyone eligible and mails them. */
function RunMatching({ onDone }: { onDone: () => void }) {
  const run = useAction();
  const [confirmRun, setConfirmRun] = useState(false);

  const runMatching = async () => {
    setConfirmRun(false);
    const result = await run.run(
      () => adminFetch<{ result: MatchingRunResult }>('/matching/run', { method: 'POST' }),
      ({ result }) =>
        [
          `${result.pairCount} çift oluşturuldu` +
            (result.presetPairCount ? ` (${result.presetPairCount} önceden belirlenen)` : '') +
            `, ${result.notified} kişiye mail kuyruğa alındı (seed ${result.seed}).`,
          result.solo ? `Tek kalan: ${soloText(result.solo)}.` : '',
          skippedText(result.skippedPresetIds),
        ]
          .filter(Boolean)
          .join(' ')
    );
    if (result) onDone();
  };

  return (
    <Section title="Eşleştirmeyi çalıştır">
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
  );
}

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

const OPT_OUT_MESSAGES = {
  PHASE_NOT_OPEN: 'Bu tercih yalnızca kayıt fazlarında (eşleştirmeden önce) değiştirilebilir.',
  ALREADY_MATCHED: 'Zaten eşleştin; tercih artık değiştirilemez.',
};

/**
 * The observer's own choice to stay out of matching (`GET/PUT /admin/observer/matching-opt-out`),
 * the one write an observer may make. Only before matching (registration phases).
 */
function ObserverOptOut() {
  const { phase } = useAppStatus();
  const state = useLoad(() => adminFetch<{ matchingOptOut: boolean }>('/observer/matching-opt-out'));
  const action = useAction(OPT_OUT_MESSAGES);
  const open = phase === 'REGISTRATION_OPEN' || phase === 'REGISTRATION_CLOSED';
  const optOut = state.data?.matchingOptOut;

  const change = async (next: boolean) => {
    const result = await action.run(
      () =>
        adminFetch<{ matchingOptOut: boolean }>('/observer/matching-opt-out', {
          method: 'PUT',
          body: { matchingOptOut: next },
        }),
      ({ matchingOptOut }) =>
        matchingOptOut ? 'Eşleştirmeye katılmayacaksın.' : 'Eşleştirmeye katılacaksın.'
    );
    if (result) state.setData(result);
  };

  return (
    <Section title="Eşleştirmeye katılım">
      <p className="admin-muted">
        Gözlemci olarak eşleştirmeye katılmamayı seçebilirsin; o zaman eşleştirmeye, önizlemeye ve
        eşleşmesizler listesine girmezsin. Yalnızca kayıt fazlarında değiştirilebilir.
      </p>
      <Feedback error={state.error} />
      {optOut !== undefined && (
        <label className="admin-check">
          <input
            type="checkbox"
            checked={optOut}
            disabled={!open || action.busy}
            onChange={(event) => void change(event.target.checked)}
          />
          Eşleştirmeye katılma
        </label>
      )}
      {!open && phase && <p className="admin-muted">{OPT_OUT_MESSAGES.PHASE_NOT_OPEN}</p>}
      <Feedback error={action.error} notice={action.notice} />
    </Section>
  );
}

/**
 * Preview (`GET /matching/preview[/latest]`), `POST /matching/run`, `POST /matching/reset`,
 * `GET /matching/unmatched`, `POST /matches`; for observers their matching opt-out.
 */
export function MatchingSection() {
  const role = useAdminRole();
  const canWrite = useCanWrite();
  const [previewKey, setPreviewKey] = useState(0);
  const manual = useAction();
  const [picked, setPicked] = useState<string[]>([]);
  const unmatched = usePaged(
    (page) =>
      adminFetch<Paged<UnmatchedParticipant>>('/matching/unmatched', {
        query: { page, pageSize: PAGE_SIZE },
      }),
    'unmatched'
  );
  const changed = () => {
    setPreviewKey((key) => key + 1);
    unmatched.reload();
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
      changed();
    }
  };

  return (
    <>
      {role === 'observer' && <ObserverOptOut />}
      {/* The match locks (pairs set before matching) are the main admin's alone. */}
      <WriteOnly>
        <MatchingPresets />
      </WriteOnly>
      <Preview key={previewKey} />

      <WriteOnly>
        <RunMatching onDone={changed} />
        <Section title="Eşleştirmeyi sıfırla">
          <ResetMatching onReset={changed} />
        </Section>
      </WriteOnly>

      <Section title="Eşleşmemiş uygun katılımcılar">
        {canWrite && <p className="admin-muted">İki kişi seçip elle eşleştirebilirsin.</p>}
        <ListState loading={unmatched.loading} error={unmatched.error} empty={!unmatched.items.length} />
        {unmatched.items.length > 0 && (
          <table className="admin-table">
            <thead>
              <tr>
                {canWrite && <th aria-label="Seç" />}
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
                  {canWrite && (
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`${participant.firstName} ${participant.lastName} seç`}
                        checked={picked.includes(participant.userId)}
                        onChange={() => toggle(participant.userId)}
                      />
                    </td>
                  )}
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
        <WriteOnly>
          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled={picked.length !== 2 || manual.busy}
            onClick={() => void matchPicked()}
          >
            Seçilen ikisini eşleştir ({picked.length}/2)
          </button>
          <Feedback error={manual.error} notice={manual.notice} />
        </WriteOnly>
      </Section>
    </>
  );
}
