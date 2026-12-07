import { Fragment, useState } from 'react';
import type { AppState } from '../../api/types';
import { PHASE_ORDER } from '../../status/phaseConfig';
import { adminFetch } from '../adminApi';
import { formatDateTime, isoToLocalInput, localInputToIso, useAction, useLoad } from '../hooks';
import { PHASE_CONFIRMATION_TEXT, PHASE_NAMES } from '../labels';
import { useCanWrite } from '../role';
import { EnumSelect, Feedback, Section, TextField } from '../ui';
import type { Settings } from '../types';

type DateField = 'registrationDeadline' | 'matchingDate' | 'revealDate' | 'eventEndDate';
const DATE_LABELS: Record<DateField, string> = {
  registrationDeadline: 'Kayıt bitişi',
  matchingDate: 'Eşleştirme',
  revealDate: 'Açıklanma',
  eventEndDate: 'Etkinlik bitişi (isteğe bağlı)',
};
/** The only date that may be left empty; emptying it removes it. */
const OPTIONAL_FIELD: DateField = 'eventEndDate';

function DatesForm({ settings, onSaved }: { settings: Settings | null; onSaved: (s: Settings) => void }) {
  const [values, setValues] = useState<Record<DateField, string>>({
    registrationDeadline: isoToLocalInput(settings?.registrationDeadline),
    matchingDate: isoToLocalInput(settings?.matchingDate),
    revealDate: isoToLocalInput(settings?.revealDate),
    eventEndDate: isoToLocalInput(settings?.eventEndDate ?? undefined),
  });
  const action = useAction();

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    // Only changed dates are sent; a first setup needs the three required ones.
    const patch: Partial<Record<DateField, string | null>> = {};
    for (const field of Object.keys(DATE_LABELS) as DateField[]) {
      const saved = isoToLocalInput(settings?.[field] ?? undefined);
      if (values[field] && values[field] !== saved) patch[field] = localInputToIso(values[field]);
      else if (field === OPTIONAL_FIELD && !values[field] && saved) patch[field] = null;
    }
    if (!Object.keys(patch).length) return;
    const result = await action.run(
      () => adminFetch<{ settings: Settings }>('/settings', { method: 'PATCH', body: patch }),
      'Tarihler kaydedildi.'
    );
    if (result) onSaved(result.settings);
  };

  return (
    <form className="admin-form" onSubmit={(event) => void save(event)}>
      <div className="admin-row">
        {(Object.keys(DATE_LABELS) as DateField[]).map((field) => (
          <TextField
            key={field}
            label={DATE_LABELS[field]}
            type="datetime-local"
            value={values[field]}
            onChange={(value) => setValues((current) => ({ ...current, [field]: value }))}
          />
        ))}
      </div>
      <p className="admin-muted">
        Saatler bu bilgisayarın saat diliminde. Sıra: kayıt bitişi ≤ eşleştirme ≤ açıklanma ≤ etkinlik bitişi.
        Etkinlik bitişinden 2 gün önce eşleşenlere hediye hatırlatması gider; ana sayfadaki geri sayım da
        sohbet fazında bu tarihe kadar sayar. Boş bırakılırsa silinir.
      </p>
      <Feedback error={action.error} notice={action.notice} />
      <div>
        <button type="submit" className="admin-button admin-button--primary" disabled={action.busy}>
          Tarihleri kaydet
        </button>
      </div>
    </form>
  );
}

function PhaseForm({ settings, onSaved }: { settings: Settings; onSaved: (s: Settings) => void }) {
  const next = PHASE_ORDER[PHASE_ORDER.indexOf(settings.currentState) + 1] as AppState | undefined;
  const [to, setTo] = useState<AppState | ''>(next ?? '');
  const [force, setForce] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const action = useAction();
  const skipping = to !== '' && to !== next;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!to) return;
    const result = await action.run(
      () =>
        adminFetch<{ settings: Settings }>('/phase', {
          method: 'POST',
          body: { to, confirmation, force: skipping ? force : false },
        }),
      (r) => `Faz değişti: ${PHASE_NAMES[r.settings.currentState]}.`
    );
    if (result) {
      setConfirmation('');
      onSaved(result.settings);
    }
  };

  return (
    <form className="admin-form" onSubmit={(event) => void submit(event)}>
      <p>
        Şu anki faz: <strong>{PHASE_NAMES[settings.currentState]}</strong>
        {next ? ` · sıradaki: ${PHASE_NAMES[next]}` : ' · son faz'}
      </p>
      <p className="admin-muted">
        Sıradaki faza geçiş, o fazın tarihini şimdiye çeker ve ilgili bildirimleri gönderir. Eşleşme fazından
        önce eşleştirme çalıştırılmış olmalı.
      </p>
      <div className="admin-row">
        <EnumSelect label="Hedef faz" value={to} options={PHASE_NAMES} onChange={setTo} any="Seç" />
        {skipping && (
          <label className="admin-check">
            <input type="checkbox" checked={force} onChange={(event) => setForce(event.target.checked)} />
            Zorla (sıradaki olmayan faza geç, geri dönüş dahil)
          </label>
        )}
      </div>
      <TextField
        label={`Onaylamak için "${PHASE_CONFIRMATION_TEXT}" yaz`}
        value={confirmation}
        onChange={setConfirmation}
        autoComplete="off"
      />
      <Feedback error={action.error} notice={action.notice} />
      <div>
        <button
          type="submit"
          className="admin-button admin-button--danger"
          disabled={
            action.busy || !to || confirmation.trim() !== PHASE_CONFIRMATION_TEXT || (skipping && !force)
          }
        >
          Fazı değiştir
        </button>
      </div>
    </form>
  );
}

/** Observers see the dates and the phase without the forms. */
function SettingsView({ settings }: { settings: Settings }) {
  return (
    <dl className="admin-dl">
      <dt>Şu anki faz</dt>
      <dd>{PHASE_NAMES[settings.currentState]}</dd>
      {(Object.keys(DATE_LABELS) as DateField[]).map((field) => (
        <Fragment key={field}>
          <dt>{DATE_LABELS[field]}</dt>
          <dd>{formatDateTime(settings[field])}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

/** `GET/PATCH /admin/settings` and `POST /admin/phase`. */
export function SettingsSection() {
  const canWrite = useCanWrite();
  const { data, setData, loading, error } = useLoad(() =>
    adminFetch<{ settings: Settings }>('/settings').catch((err: unknown) => {
      // No settings yet (new season): the dates form creates them.
      if (err && typeof err === 'object' && 'code' in err && err.code === 'GLOBAL_SETTINGS_NOT_SET')
        return { settings: null };
      throw err;
    })
  );
  const settings = data?.settings ?? null;
  const save = (next: Settings) => setData({ settings: next });

  return (
    <>
      <Section title="Tarihler">
        <Feedback error={error} />
        {loading && !data && <p className="admin-muted">Yükleniyor...</p>}
        {data && (
          <>
            {!settings && (
              <p className="admin-notice">
                {canWrite ? 'Ayarlar henüz yok: üç tarihi de girip kaydet.' : 'Ayarlar henüz yok.'}
              </p>
            )}
            {settings && <p className="admin-muted">Son güncelleme: {formatDateTime(settings.updatedAt)}</p>}
            {canWrite ? (
              <DatesForm key={settings?.updatedAt ?? 'new'} settings={settings} onSaved={save} />
            ) : (
              settings && <SettingsView settings={settings} />
            )}
          </>
        )}
      </Section>
      {settings && canWrite && (
        <Section title="Faz">
          <PhaseForm key={settings.currentState} settings={settings} onSaved={save} />
        </Section>
      )}
    </>
  );
}
