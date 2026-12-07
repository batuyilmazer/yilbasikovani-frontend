import { adminFetch } from '../adminApi';
import { useLoad } from '../hooks';
import { Feedback, JsonView, Section } from '../ui';
import { PHASE_NAMES } from '../labels';
import { useCanWrite } from '../role';
import type { Overview } from '../types';

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="admin-stat">
      <span className="admin-stat__value">{value}</span>
      <span className="admin-stat__label">{label}</span>
    </div>
  );
}

/** `GET /admin/overview`: the numbers on one screen. Observers do not see the message count. */
export function OverviewSection() {
  const canWrite = useCanWrite();
  const { data, loading, error, reload } = useLoad(() => adminFetch<{ overview: Overview }>('/overview'));
  const overview = data?.overview;
  return (
    <Section
      title="Genel bakış"
      actions={
        <button type="button" className="admin-button" onClick={reload} disabled={loading}>
          Yenile
        </button>
      }
    >
      <Feedback error={error} />
      {loading && !overview && <p className="admin-muted">Yükleniyor...</p>}
      {overview && (
        <>
          <p>
            Şu anki faz: <strong>{overview.phase ? PHASE_NAMES[overview.phase] : 'ayarlanmamış'}</strong>
          </p>
          <div className="admin-stats">
            <Stat label="Kullanıcı" value={overview.users.total} />
            <Stat label="Doğrulanmış" value={overview.users.verified} />
            <Stat label="Doğrulanmamış" value={overview.users.unverified} />
            <Stat label="Askıda" value={overview.users.suspended} />
            <Stat label="Kilitli" value={overview.users.locked} />
            <Stat label="Katılımcı" value={overview.participants.total} />
            <Stat label="Eşleşmeye uygun" value={overview.participants.eligible} />
            <Stat label="Eşleşme" value={overview.matches.total} />
            <Stat label="Eşleşmemiş uygun" value={overview.matches.unmatchedEligible} />
            <Stat label="Açık rapor" value={overview.reports.open} />
            {canWrite && <Stat label="Mesaj" value={overview.messages.total} />}
          </div>
          {overview.mailQueue && (
            <>
              <h3 className="admin-subtitle">Mail kuyruğu</h3>
              <div className="admin-stats">
                {Object.entries(overview.mailQueue).map(([key, value]) => (
                  <Stat key={key} label={key} value={value} />
                ))}
              </div>
            </>
          )}
          <JsonView value={canWrite ? overview : { ...overview, messages: undefined }} />
        </>
      )}
    </Section>
  );
}
