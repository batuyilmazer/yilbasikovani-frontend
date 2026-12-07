import { useState } from 'react';
import { DEPARTMENT_LABELS } from '../../api/types';
import { adminFetch, segment } from '../adminApi';
import { formatDateTime, useAction, useLoad } from '../hooks';
import { useCanWrite } from '../role';
import { Badge, Feedback, ListState, Section, TextField, WriteOnly } from '../ui';
import type { AdminUser, MatchingPreset, Paged, PresetSide } from '../types';

const PRESET_MESSAGES = {
  PHASE_NOT_OPEN: 'Önceden belirlenen eşleşme yalnızca kayıt fazlarında (eşleştirmeden önce) eklenebilir.',
  NOT_ELIGIBLE:
    'İki kişi de doğrulanmış, askıda olmayan ve eşleştirmeye katılmamayı seçmemiş katılımcılar olmalı.',
};

interface Candidate {
  id: string;
  email: string;
  name: string;
}

const toCandidate = (user: AdminUser): Candidate => ({
  id: user.id,
  email: user.email,
  name: user.participant ? `${user.participant.firstName} ${user.participant.lastName}` : '—',
});

/**
 * Finds a participant through `GET /admin/users` (email or first name, matched anywhere in it),
 * only among verified, not suspended people with a participant record.
 */
async function searchParticipants(text: string): Promise<Candidate[]> {
  const base = { hasParticipant: 'true', emailVerified: 'true', isSuspended: 'false', pageSize: 8 };
  const [byEmail, byName] = await Promise.all([
    adminFetch<Paged<AdminUser>>('/users', { query: { ...base, email: text } }),
    adminFetch<Paged<AdminUser>>('/users', { query: { ...base, firstName: text } }),
  ]);
  const seen = new Set<string>();
  return [...byEmail.items, ...byName.items]
    .filter((user) => !seen.has(user.id) && !!seen.add(user.id))
    .map(toCandidate)
    .slice(0, 8);
}

function ParticipantPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Candidate | null;
  onChange: (candidate: Candidate | null) => void;
}) {
  const [text, setText] = useState('');
  const [results, setResults] = useState<Candidate[] | null>(null);
  const search = useAction();

  if (value)
    return (
      <div className="admin-field">
        <span>{label}</span>
        <span className="admin-inline-form">
          <strong>{value.name}</strong> <span className="admin-muted">{value.email}</span>
          <button type="button" className="admin-button" onClick={() => onChange(null)}>
            Değiştir
          </button>
        </span>
      </div>
    );

  const find = async () => {
    const found = await search.run(() => searchParticipants(text.trim()));
    if (found) setResults(found);
  };

  return (
    <div className="admin-field">
      <div className="admin-inline-form">
        <TextField
          label={`${label} (e-posta ya da ad)`}
          value={text}
          onChange={(next) => {
            setText(next);
            setResults(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              if (text.trim()) void find();
            }
          }}
          autoComplete="off"
        />
        <button
          type="button"
          className="admin-button"
          disabled={search.busy || !text.trim()}
          onClick={() => void find()}
        >
          Ara
        </button>
      </div>
      <Feedback error={search.error} />
      {results && !results.length && <p className="admin-muted">Uygun katılımcı bulunamadı.</p>}
      {results && results.length > 0 && (
        <ul className="admin-list">
          {results.map((candidate) => (
            <li key={candidate.id}>
              <button type="button" className="admin-link" onClick={() => onChange(candidate)}>
                {candidate.name}
              </button>{' '}
              <span className="admin-muted">{candidate.email}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** `POST /admin/matching/presets`. */
function AddPreset({ onAdded }: { onAdded: () => void }) {
  const [a, setA] = useState<Candidate | null>(null);
  const [b, setB] = useState<Candidate | null>(null);
  // Bumped after a save so both pickers start over (no stale search results).
  const [round, setRound] = useState(0);
  const action = useAction(PRESET_MESSAGES);

  const add = async () => {
    if (!a || !b) return;
    const result = await action.run(
      () =>
        adminFetch('/matching/presets', {
          method: 'POST',
          body: { participantAId: a.id, participantBId: b.id },
        }),
      `${a.name} ile ${b.name} birlikte eşleşecek.`
    );
    if (result) {
      setA(null);
      setB(null);
      setRound((value) => value + 1);
      onAdded();
    }
  };

  return (
    <div className="admin-form admin-card">
      <strong>Yeni çift</strong>
      <ParticipantPicker key={`a${round}`} label="Kişi A" value={a} onChange={setA} />
      <ParticipantPicker key={`b${round}`} label="Kişi B" value={b} onChange={setB} />
      <Feedback error={action.error} notice={action.notice} />
      <div>
        <button
          type="button"
          className="admin-button admin-button--primary"
          disabled={!a || !b || a.id === b.id || action.busy}
          onClick={() => void add()}
        >
          Çifti kaydet
        </button>
      </div>
    </div>
  );
}

function PresetPerson({ side }: { side: PresetSide }) {
  return (
    <>
      {side.firstName} {side.lastName}{' '}
      {!side.eligible && <Badge tone="warn">Uygun değil: eşleştirmede atlanır</Badge>}
      <div className="admin-muted">
        {side.email} · {DEPARTMENT_LABELS[side.department] ?? side.department}
      </div>
    </>
  );
}

function PresetRow({ preset, onDeleted }: { preset: MatchingPreset; onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const action = useAction();
  const canWrite = useCanWrite();

  const remove = async () => {
    const result = await action.run(() =>
      adminFetch(`/matching/presets/${segment(preset.id)}`, { method: 'DELETE' })
    );
    if (result) onDeleted();
  };

  return (
    <tr>
      <td>
        <PresetPerson side={preset.participantA} />
      </td>
      <td>
        <PresetPerson side={preset.participantB} />
      </td>
      <td>
        {preset.createdBy}
        <div className="admin-muted">{formatDateTime(preset.createdAt)}</div>
      </td>
      {canWrite && (
        <td className="admin-nowrap">
          {confirming ? (
            <span className="admin-inline-form">
              <button
                type="button"
                className="admin-button admin-button--danger"
                disabled={action.busy}
                onClick={() => void remove()}
              >
                Evet, sil
              </button>
              <button type="button" className="admin-button" onClick={() => setConfirming(false)}>
                Vazgeç
              </button>
            </span>
          ) : (
            <button type="button" className="admin-button" onClick={() => setConfirming(true)}>
              Sil
            </button>
          )}
          <Feedback error={action.error} />
        </td>
      )}
    </tr>
  );
}

/**
 * Pairs the admin sets before matching (K-026), e.g. a couple who want each other. Matching and
 * the preview pair them first. The people are told nothing extra: their match notice is the same.
 */
export function MatchingPresets() {
  const list = useLoad(() => adminFetch<{ presets: MatchingPreset[] }>('/matching/presets'));
  const presets = list.data?.presets ?? [];

  return (
    <Section title="Önceden belirlenen eşleşmeler">
      <p className="admin-muted">
        Eşleştirme önce bu çiftleri yapar, kalanları algoritmayla eşleştirir. Kişilere ayrıca bir şey
        bildirilmez. Eklemek yalnızca kayıt fazlarında, eşleştirmeden önce olur; silmek her zaman, ama
        eşleştirme yapıldıysa etkisi yok. Taraflardan biri eşleştirme anında uygun değilse çift atlanır,
        diğeri normal eşleştirmeye girer.
      </p>
      <ListState loading={list.loading && !list.data} error={list.error} empty={!presets.length} />
      {presets.length > 0 && (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Kişi A</th>
              <th>Kişi B</th>
              <th>Ekleyen</th>
              <WriteOnly>
                <th aria-label="İşlemler" />
              </WriteOnly>
            </tr>
          </thead>
          <tbody>
            {presets.map((preset) => (
              <PresetRow key={preset.id} preset={preset} onDeleted={list.reload} />
            ))}
          </tbody>
        </table>
      )}
      <WriteOnly>
        <AddPreset onAdded={list.reload} />
      </WriteOnly>
    </Section>
  );
}
