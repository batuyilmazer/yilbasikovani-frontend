import { useState } from 'react';
import { adminFetch } from '../adminApi';
import { useAction } from '../hooks';
import { REMATCH_CONFIRMATION_TEXT } from '../labels';
import { formatScore } from '../matchingFormat';
import { Feedback, ScoreBadge, Stat, TextField } from '../ui';
import type { RematchPair, RematchPerson, RematchResult } from '../types';

const REMATCH_MESSAGES = {
  PHASE_NOT_OPEN:
    'Yeniden eşleştirme yalnızca eşleşmeler açıklandıktan sonra, etkinlik bitene kadar yapılabilir.',
  POOL_CHANGED: 'Hesap sırasında veri değişti. Önizlemeyi yenileyip tekrar dene.',
};

const name = (person: RematchPerson) =>
  `${person.firstName} ${person.lastName}`.trim() || person.email || '(adı yok)';

function Person({ person }: { person: RematchPerson }) {
  return (
    <>
      {name(person)}
      <div className="admin-muted">{person.email}</div>
    </>
  );
}

function Pairs({ title, pairs }: { title: string; pairs: RematchPair[] }) {
  return (
    <>
      <h4 className="admin-subtitle">
        {title} ({pairs.length})
      </h4>
      {pairs.length > 0 && (
        <div className="admin-table-scroll">
          <table className="admin-table" aria-label={title}>
            <thead>
              <tr>
                <th>A</th>
                <th>B</th>
                <th>Uyum puanı</th>
              </tr>
            </thead>
            <tbody>
              {pairs.map(({ participantA, participantB, score, lowScore }) => (
                <tr key={participantA.userId}>
                  <td>
                    <Person person={participantA} />
                  </td>
                  <td>
                    <Person person={participantB} />
                  </td>
                  <td>
                    {formatScore(score)} <ScoreBadge lowScore={lowScore} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** The plan of a dry run, or what a real run did. */
function Plan({ result }: { result: RematchResult }) {
  const { summary, kept, untouched, done } = result;
  return (
    <>
      <div className="admin-stats">
        <Stat label={done ? 'Kapanan eşleşme' : 'Kapanacak eşleşme'} value={summary.endedMatchCount} />
        <Stat label={done ? 'Kurulan eşleşme' : 'Kurulacak eşleşme'} value={summary.newMatchCount} />
        <Stat label={done ? 'Eşi değişen kişi' : 'Eşi değişecek kişi'} value={summary.changedUserCount} />
      </div>
      <Pairs title="İnaktiflerin yeni çiftleri" pairs={result.inactivePairs} />
      <Pairs title="Aktiflerin yeni çiftleri" pairs={result.activePairs} />
      {kept.pairs.length + kept.people.length > 0 && (
        <>
          <h4 className="admin-subtitle">Sayı tek olduğu için olduğu gibi kalanlar</h4>
          <ul>
            {kept.pairs.map((pair) => (
              <li key={pair.matchId}>
                {name(pair.inactive)} (inaktif) ↔ {name(pair.active)}: eşleşmeleri sürer
              </li>
            ))}
            {kept.people.map((person) => (
              <li key={person.userId}>
                {name(person)}:{' '}
                {person.matchId ? 'eşi askıda olan eşleşmesinde kalır' : 'eşleşmesi olmadan kalır'}
              </li>
            ))}
          </ul>
        </>
      )}
      <h4 className="admin-subtitle">Dokunulmayanlar</h4>
      <div className="admin-stats">
        <Stat label="İki tarafı da inaktif eşleşme" value={untouched.bothInactivePairs} />
        <Stat label="Uyarı maili almamış inaktif" value={untouched.notWarned} />
        <Stat label="Uyarı süresi dolmamış" value={untouched.deadlinePending} />
        <Stat label="Eşleşmesi yok, son günlerde girmemiş" value={untouched.unmatchedNotSeen} />
        <Stat label="Önceden belirlenen çift" value={untouched.presetPairs} />
      </div>
    </>
  );
}

/**
 * `POST /admin/inactivity/rematch`: the plan first, then the real run with a typed confirmation.
 * There is no undo. The run uses the threshold of the plan, and makes the same pairs as long as
 * nothing changed in between.
 */
export function RematchForm({ days, onDone }: { days: number | null; onDone: () => void }) {
  const [plan, setPlan] = useState<RematchResult | null>(null);
  const [finished, setFinished] = useState<RematchResult | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const action = useAction(REMATCH_MESSAGES);
  // A plan is only good for the threshold it was made with.
  const preview = plan?.seenWithinDays === days ? plan : null;

  const post = (body: { seenWithinDays: number; dryRun?: boolean; confirmation?: string }) =>
    adminFetch<{ result: RematchResult }>('/inactivity/rematch', { method: 'POST', body }).then(
      ({ result }) => result
    );

  const makePlan = async () => {
    if (days === null) return;
    setPlan(null);
    setFinished(null);
    setConfirmation('');
    const result = await action.run(() => post({ seenWithinDays: days, dryRun: true }));
    if (result) setPlan(result);
  };

  const rematch = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!preview) return;
    // Whatever the answer is, the plan was used: a retry starts from a fresh one.
    setPlan(null);
    setConfirmation('');
    const result = await action.run(
      () => post({ seenWithinDays: preview.seenWithinDays, confirmation: REMATCH_CONFIRMATION_TEXT }),
      ({ summary, mailQueued }) =>
        `${summary.newMatchCount} yeni eşleşme kuruldu, ${summary.changedUserCount} kişinin eşi değişti. ` +
        `${mailQueued} mail gönderim kuyruğuna alındı.`
    );
    if (result) {
      setFinished(result);
      onDone();
    }
  };

  const mailMissing = finished !== null && finished.mailQueued < finished.summary.changedUserCount;

  return (
    <>
      <h3 className="admin-subtitle">Yeniden eşleştirme</h3>
      <p className="admin-muted">
        Uyarılmış, son tarihi geçmiş ve hâlâ inaktif olanlar kendi aralarında, açıkta kalan aktif eşleri kendi
        aralarında eşleştirilir. Eşi değişen herkese mail ve bildirim gider.
      </p>
      <div>
        <button
          type="button"
          className="admin-button"
          disabled={days === null || action.busy}
          onClick={() => void makePlan()}
        >
          Yeniden eşleştirmeyi önizle
        </button>
      </div>
      <Feedback error={action.error} notice={action.notice} />
      {mailMissing && (
        <Feedback
          error={`Mailler kuyruğa alınamadı: ${finished.summary.changedUserCount} kişinin eşi değişti ama ${finished.mailQueued} mail kuyrukta. Eşleşmeler kuruldu; yeniden eşleştirmeyi tekrar çalıştırma, kişilere ayrıca haber ver.`}
        />
      )}
      {finished && <Plan result={finished} />}
      {preview && (
        <>
          <Plan result={preview} />
          {preview.untouched.notWarned > 0 && (
            <p>
              <strong>{preview.untouched.notWarned}</strong> inaktif kişi uyarı maili almadığı için
              eşleştirmeye girmiyor. Girmeleri için önce uyarı maili gönder.
            </p>
          )}
          {preview.summary.newMatchCount === 0 ? (
            <p role="status">Yeniden eşleştirilecek kimse yok.</p>
          ) : (
            <form className="admin-form" onSubmit={(event) => void rematch(event)}>
              <p>
                <strong>Bu işlem geri alınamaz.</strong> {preview.summary.changedUserCount} kişinin eşi
                değişir; eski eşlerinin sohbeti ve çizimleri uygulamada artık görünmez.
              </p>
              <TextField
                label={`Onaylamak için "${REMATCH_CONFIRMATION_TEXT}" yaz`}
                value={confirmation}
                onChange={setConfirmation}
                autoComplete="off"
              />
              <div>
                <button
                  type="submit"
                  className="admin-button admin-button--danger"
                  disabled={action.busy || confirmation.trim() !== REMATCH_CONFIRMATION_TEXT}
                >
                  Yeniden eşleştir
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </>
  );
}
