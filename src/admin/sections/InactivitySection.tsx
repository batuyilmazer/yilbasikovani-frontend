import { useState } from 'react';
import { adminFetch } from '../adminApi';
import { formatDateTime, formatIstanbul, istanbulInputToIso, useAction, useLoad } from '../hooks';
import { INACTIVITY_REASON_NAMES } from '../labels';
import {
  Badge,
  BoolSelect,
  EnumSelect,
  Feedback,
  ListState,
  Section,
  Stat,
  TextField,
  WriteOnly,
} from '../ui';
import { RematchForm } from './RematchForm';
import type { Inactivity, InactivityReason, InactivityWarningResult, InactiveUser } from '../types';

const DEFAULT_DAYS = 5;
const MAX_DAYS = 30;

/** The whole number of days typed, or null when the backend would refuse it. */
const parseDays = (text: string): number | null => {
  const days = /^\d{1,2}$/.test(text.trim()) ? Number(text) : 0;
  return days >= 1 && days <= MAX_DAYS ? days : null;
};

const WARNING_MESSAGES = {
  VALIDATION_ERROR: 'Son tarih geçersiz. Gelecekte bir tarih ve saat seç.',
  PHASE_NOT_OPEN:
    'Uyarı maili yalnızca eşleşmeler açıklandıktan sonra, etkinlik bitene kadar gönderilebilir.',
  NO_RECIPIENTS: 'Uyarılacak yeni kimse yok.',
};

/**
 * `POST /admin/inactivity/warnings`: count first, then send. One person gets one mail per match,
 * so a wrong deadline cannot be corrected with a second mail: the count shows the deadline the
 * backend understood, and sending uses exactly what was counted.
 */
function WarningForm({ days, onSent }: { days: number | null; onSent: () => void }) {
  const [deadline, setDeadline] = useState('');
  const [counted, setCounted] = useState<{ input: string; result: InactivityWarningResult } | null>(null);
  const action = useAction(WARNING_MESSAGES);
  // A count is only good for the threshold and the deadline it was made with.
  const preview =
    counted && counted.input === deadline && counted.result.seenWithinDays === days ? counted.result : null;

  const post = (body: { seenWithinDays: number; deadline: string; dryRun: boolean }) =>
    adminFetch<{ result: InactivityWarningResult }>('/inactivity/warnings', { method: 'POST', body }).then(
      ({ result }) => result
    );

  const count = async () => {
    if (days === null) return;
    setCounted(null);
    const result = await action.run(() =>
      post({ seenWithinDays: days, deadline: istanbulInputToIso(deadline), dryRun: true })
    );
    if (result) setCounted({ input: deadline, result });
  };

  const send = async () => {
    if (!preview) return;
    const { seenWithinDays, deadline: countedDeadline } = preview;
    setCounted(null);
    const result = await action.run(
      () => post({ seenWithinDays, deadline: countedDeadline, dryRun: false }),
      ({ recipientCount }) => `${recipientCount} mail gönderim kuyruğuna alındı.`
    );
    if (result) onSent();
  };

  return (
    <>
      <h3 className="admin-subtitle">Uyarı maili</h3>
      <p className="admin-muted">
        Listedeki kişilerden bu eşleşmesi için daha önce uyarılmamış olanlara gider. Aynı eşleşme için ikinci
        mail gitmez, yani gönderilen son tarih sonradan düzeltilemez.
      </p>
      <div className="admin-row">
        <TextField
          label="Son tarih (Türkiye saati)"
          type="datetime-local"
          value={deadline}
          onChange={setDeadline}
        />
        <button
          type="button"
          className="admin-button"
          disabled={days === null || !deadline || action.busy}
          onClick={() => void count()}
        >
          Kaç kişiye gideceğini gör
        </button>
        <button
          type="button"
          className="admin-button admin-button--danger"
          disabled={!preview?.recipientCount || action.busy}
          onClick={() => void send()}
          title={preview ? undefined : 'Önce alıcı sayısını gör'}
        >
          Gönder
        </button>
      </div>
      {preview && (
        <p role="status">
          {preview.recipientCount ? (
            <>
              <strong>{preview.recipientCount}</strong> kişiye gidecek, {preview.alreadyWarned} kişi daha önce
              uyarıldı. Eşik: {preview.seenWithinDays} gün. Mailde yazacak son tarih:{' '}
              <strong>{formatIstanbul(preview.deadline)}</strong>.
            </>
          ) : (
            `${WARNING_MESSAGES.NO_RECIPIENTS} ${preview.alreadyWarned} kişi daha önce uyarıldı.`
          )}
        </p>
      )}
      <Feedback error={action.error} notice={action.notice} />
    </>
  );
}

function Summary({ summary }: { summary: Inactivity['summary'] }) {
  const distribution = Object.entries(summary.notSeenByDays);
  return (
    <>
      <div className="admin-stats">
        <Stat label="Değerlendirilen" value={summary.evaluated} />
        <Stat label="İnaktif" value={summary.inactive} />
        <Stat label="Yalnızca giriş yapmadı" value={summary.notSeenOnly} />
        <Stat label="Yalnızca etkileşmedi" value={summary.noEngagementOnly} />
        <Stat label="İkisi de" value={summary.both} />
        <Stat label="Hiç giriş kaydı yok" value={summary.neverSeen} />
        <Stat label="İki tarafı da inaktif eşleşme" value={summary.pairs.bothInactive} />
        <Stat label="Tek tarafı inaktif eşleşme" value={summary.pairs.oneInactive} />
        <Stat label="Daha önce uyarılmış" value={summary.alreadyWarned} />
      </div>
      <p className="admin-muted">
        Değerlendirme dışı: önceden belirlenen {summary.presetPairsSkipped} çift, askıdaki{' '}
        {summary.suspendedSkipped} hesap.
      </p>
      <h3 className="admin-subtitle">Kaç gündür girmeyen kaç kişi var</h3>
      <table className="admin-table">
        <thead>
          <tr>
            {distribution.map(([days]) => (
              <th key={days} scope="col">
                {days} gün
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {distribution.map(([days, count]) => (
              <td key={days}>{count}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </>
  );
}

function InactiveList({
  users,
  onOpenUser,
}: {
  users: InactiveUser[];
  onOpenUser: (userId: string) => void;
}) {
  const [reason, setReason] = useState<InactivityReason | ''>('');
  const [warned, setWarned] = useState('');
  const shown = users.filter(
    (user) =>
      (!reason || user.reasons.includes(reason)) &&
      (!warned || (user.warnedAt !== null) === (warned === 'true'))
  );
  return (
    <>
      <h3 className="admin-subtitle">Kişiler</h3>
      <div className="admin-filters">
        <EnumSelect label="Sebep" value={reason} options={INACTIVITY_REASON_NAMES} onChange={setReason} />
        <BoolSelect
          label="Uyarı maili"
          value={warned}
          onChange={setWarned}
          yes="Gönderildi"
          no="Gönderilmedi"
        />
        <span className="admin-muted">
          {shown.length} / {users.length} kişi
        </span>
      </div>
      <ListState loading={false} error="" empty={!shown.length} />
      {shown.length > 0 && (
        <div className="admin-table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Kişi</th>
                <th>Son giriş</th>
                <th>Sebep</th>
                <th>Uyarı maili</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((user) => (
                <tr key={`${user.matchId}:${user.userId}`}>
                  <td>
                    <button type="button" className="admin-link" onClick={() => onOpenUser(user.userId)}>
                      {`${user.firstName} ${user.lastName}`.trim() || '(adı yok)'}
                    </button>
                    <div className="admin-muted">{user.email}</div>
                  </td>
                  <td>{user.lastSeenAt ? formatDateTime(user.lastSeenAt) : 'Hiç'}</td>
                  <td>
                    <span className="admin-badges">
                      {user.reasons.map((value) => (
                        <Badge key={value} tone="warn">
                          {INACTIVITY_REASON_NAMES[value] ?? value}
                        </Badge>
                      ))}
                      {user.partnerInactive && <Badge tone="bad">Eşi de inaktif</Badge>}
                    </span>
                  </td>
                  <td>{formatDateTime(user.warnedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/**
 * `GET /admin/inactivity`: matched people who do not sign in or do nothing towards their partner,
 * and the "your match may change" mail to them. Main admin only, the list included.
 */
export function InactivitySection({ onOpenUser }: { onOpenUser: (userId: string) => void }) {
  const [draft, setDraft] = useState(String(DEFAULT_DAYS));
  const [lastDays, setLastDays] = useState(DEFAULT_DAYS);
  const days = parseDays(draft);
  const { data, loading, error, reload } = useLoad(
    () => adminFetch<Inactivity>('/inactivity', { query: { seenWithinDays: lastDays } }),
    String(lastDays)
  );
  // While another threshold loads (or after it failed), the previous answer is not this one's.
  const current = data?.params.seenWithinDays === lastDays ? data : null;

  return (
    <Section
      title="İnaktif kişiler"
      actions={
        <button type="button" className="admin-button" onClick={reload} disabled={loading}>
          Yenile
        </button>
      }
    >
      <p className="admin-muted">
        Son günlerde giriş yapmayan ya da eşleşmeden beri eşine dönük hiçbir şey yapmayan (keşif sorusu, oyun,
        mesaj) kişiler.
      </p>
      <div className="admin-filters">
        <TextField
          label="Kaç gündür girmeyen inaktif sayılsın"
          type="number"
          min={1}
          max={MAX_DAYS}
          value={draft}
          aria-invalid={days === null}
          onChange={(value) => {
            setDraft(value);
            const next = parseDays(value);
            if (next !== null) setLastDays(next);
          }}
        />
      </div>
      {days === null && <Feedback error={`1 ile ${MAX_DAYS} arasında bir gün sayısı yaz.`} />}
      <Feedback error={error} />
      {loading && !current && <p className="admin-muted">Yükleniyor...</p>}
      {days !== null && current && <Summary summary={current.summary} />}
      <WriteOnly>
        <WarningForm days={current ? days : null} onSent={reload} />
        <RematchForm days={current ? days : null} onDone={reload} />
      </WriteOnly>
      {days !== null && current && <InactiveList users={current.users} onOpenUser={onOpenUser} />}
    </Section>
  );
}
