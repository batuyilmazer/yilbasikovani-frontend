import { useState } from 'react';
import { DEPARTMENT_LABELS, GENDER_LABELS, type Department, type Gender } from '../../api/types';
import { adminFetch, segment } from '../adminApi';
import { PAGE_SIZE, formatDateTime, useAction, useLoad, usePaged } from '../hooks';
import {
  Badge,
  BoolSelect,
  EnumSelect,
  Feedback,
  JsonView,
  ListState,
  Pager,
  Section,
  TextField,
  WriteOnly,
} from '../ui';
import { hobbyList } from '../matchingFormat';
import { useCanWrite } from '../role';
import type { AdminObserver, AdminUser, Paged } from '../types';

interface Filters {
  email: string;
  firstName: string;
  lastName: string;
  emailVerified: string;
  isSuspended: string;
  hasParticipant: string;
  department: Department | '';
  gender: Gender | '';
}

const EMPTY: Filters = {
  email: '',
  firstName: '',
  lastName: '',
  emailVerified: '',
  isSuspended: '',
  hasParticipant: '',
  department: '',
  gender: '',
};

const fullName = (user: AdminUser) =>
  user.participant ? `${user.participant.firstName} ${user.participant.lastName}` : '—';

const isLocked = (user: AdminUser) => !!user.lockUntil && Date.parse(user.lockUntil) > Date.now();

function UserBadges({ user }: { user: AdminUser }) {
  return (
    <span className="admin-badges">
      <Badge tone={user.emailVerified ? 'good' : 'warn'}>
        {user.emailVerified ? 'Doğrulanmış' : 'Doğrulanmamış'}
      </Badge>
      {user.isSuspended && <Badge tone="bad">Askıda</Badge>}
      {isLocked(user) && <Badge tone="warn">Kilitli</Badge>}
    </span>
  );
}

/** Reason prompt for suspend / reset-nickname (the backend wants 1–500 characters). */
function ReasonAction({
  label,
  danger,
  busy,
  onSubmit,
}: {
  label: string;
  danger?: boolean;
  busy: boolean;
  onSubmit: (reason: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  if (!open)
    return (
      <button
        type="button"
        className={`admin-button${danger ? ' admin-button--danger' : ''}`}
        onClick={() => setOpen(true)}
      >
        {label}
      </button>
    );
  return (
    <form
      className="admin-inline-form"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(reason.trim());
        setOpen(false);
        setReason('');
      }}
    >
      <input
        aria-label={`${label}: sebep`}
        placeholder="Sebep (kayda geçer)"
        value={reason}
        maxLength={500}
        onChange={(event) => setReason(event.target.value)}
      />
      <button
        type="submit"
        className={`admin-button${danger ? ' admin-button--danger' : ''}`}
        disabled={busy || !reason.trim()}
      >
        {label}
      </button>
      <button type="button" className="admin-button" onClick={() => setOpen(false)}>
        Vazgeç
      </button>
    </form>
  );
}

const GRANTED_NOTICE = 'Gözlemci yapıldı. Admin panelini salt okunur görebilir.';
const GRANT_MESSAGES = {
  NOT_ELIGIBLE: 'Yalnızca doğrulanmış ve askıda olmayan kullanıcılar gözlemci yapılabilir.',
};
const sameEmail = (typed: string, email: string) =>
  typed.trim().toLocaleLowerCase('en') === email.trim().toLocaleLowerCase('en');

/**
 * `POST /admin/observers`: the main admin grants read-only access. The person's email is typed
 * again so the wrong row cannot be granted by a slip; the backend checks it as well.
 */
function GrantObserver({ user, onGranted }: { user: AdminUser; onGranted: () => void }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const action = useAction(GRANT_MESSAGES);

  const grant = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await action.run(() =>
      adminFetch<{ observer: unknown }>('/observers', {
        method: 'POST',
        body: { userId: user.id, confirmEmail: typed.trim() },
      })
    );
    if (result) {
      setOpen(false);
      setTyped('');
      onGranted();
    }
  };

  // The success notice is shown by UserDetail: this form is gone once the user is an observer.
  if (!open)
    return (
      <button type="button" className="admin-button" onClick={() => setOpen(true)}>
        Gözlemci yap
      </button>
    );
  return (
    <form className="admin-form admin-card" onSubmit={(event) => void grant(event)}>
      <p className="admin-muted">
        Gözlemci, admin panelindeki her şeyi (kullanıcılar, eşleşmeler, mesajlar, raporlar) görür ama hiçbir
        işlem yapamaz. Onaylamak için kişinin e-postasını yaz.
      </p>
      <TextField
        label="Kişinin e-postası"
        value={typed}
        onChange={setTyped}
        autoComplete="off"
        spellCheck={false}
        placeholder={user.email}
      />
      <Feedback error={action.error} />
      <div className="admin-actions">
        <button
          type="submit"
          className="admin-button admin-button--primary"
          disabled={action.busy || !sameEmail(typed, user.email)}
        >
          Gözlemci yap
        </button>
        <button
          type="button"
          className="admin-button"
          onClick={() => {
            setOpen(false);
            setTyped('');
            action.clear();
          }}
        >
          Vazgeç
        </button>
      </div>
    </form>
  );
}

function UserDetail({
  id,
  observer,
  onChanged,
  onDeleted,
  onObserversChanged,
}: {
  id: string;
  /** Set when this user is an observer (from `GET /admin/observers`). */
  observer: AdminObserver | undefined;
  onChanged: () => void;
  onDeleted: () => void;
  onObserversChanged: () => void;
}) {
  const { data, setData, loading, error } = useLoad(
    () => adminFetch<{ user: AdminUser & Record<string, unknown> }>(`/users/${segment(id)}`),
    id
  );
  const action = useAction();
  const [confirmDelete, setConfirmDelete] = useState('');
  const [granted, setGranted] = useState(false);
  const user = data?.user;

  const post = async (path: string, notice: string, body?: unknown) => {
    const result = await action.run(
      () => adminFetch<{ user: AdminUser }>(`/users/${segment(id)}/${path}`, { method: 'POST', body }),
      notice
    );
    if (result && user) {
      setData({ user: { ...user, ...result.user } });
      onChanged();
    }
  };

  const remove = async () => {
    const done = await action.run(
      () => adminFetch(`/users/${segment(id)}`, { method: 'DELETE' }),
      'Kullanıcı silindi.'
    );
    if (done !== undefined) onDeleted();
  };

  if (loading && !user) return <p className="admin-muted">Yükleniyor...</p>;
  if (error) return <Feedback error={error} />;
  if (!user) return null;

  return (
    <div className="admin-detail">
      <h3 className="admin-subtitle">
        {user.email} <UserBadges user={user} />
        {observer && <Badge tone="neutral">Gözlemci</Badge>}
      </h3>
      <dl className="admin-dl">
        <dt>Ad</dt>
        <dd>{fullName(user)}</dd>
        <dt>Takma ad</dt>
        <dd>{user.nickname ?? '—'}</dd>
        {user.participant && (
          <>
            <dt>Bölüm</dt>
            <dd>{DEPARTMENT_LABELS[user.participant.department] ?? user.participant.department}</dd>
            <dt>Cinsiyet</dt>
            <dd>{GENDER_LABELS[user.participant.gender] ?? user.participant.gender}</dd>
            <dt>Hobiler</dt>
            <dd>{hobbyList(user.participant.interests)}</dd>
          </>
        )}
        <dt>Kayıt</dt>
        <dd>{formatDateTime(user.createdAt)}</dd>
        <dt>Son giriş</dt>
        <dd>{formatDateTime(user.lastLoginAt)}</dd>
        <dt>Hatalı giriş</dt>
        <dd>
          {user.failedLoginCount}
          {isLocked(user) && ` · ${formatDateTime(user.lockUntil)} tarihine kadar kilitli`}
        </dd>
        {user.isSuspended && (
          <>
            <dt>Askı</dt>
            <dd>
              {formatDateTime(user.suspendedAt)} · {user.suspendReason}
            </dd>
          </>
        )}
      </dl>

      <WriteOnly>
        <div className="admin-actions">
          {user.isSuspended ? (
            <button
              type="button"
              className="admin-button"
              disabled={action.busy}
              onClick={() => void post('unsuspend', 'Askı kaldırıldı.')}
            >
              Askıyı kaldır
            </button>
          ) : (
            <ReasonAction
              label="Askıya al"
              danger
              busy={action.busy}
              onSubmit={(reason) => void post('suspend', 'Askıya alındı.', { reason })}
            />
          )}
          {isLocked(user) && (
            <button
              type="button"
              className="admin-button"
              disabled={action.busy}
              onClick={() => void post('unlock', 'Kilit açıldı.')}
            >
              Kilidi aç
            </button>
          )}
          {!user.emailVerified && (
            <button
              type="button"
              className="admin-button"
              disabled={action.busy}
              onClick={() => void post('verify-email', 'E-posta doğrulandı.')}
            >
              E-postayı doğrula
            </button>
          )}
          {user.nickname && (
            <ReasonAction
              label="Takma adı sıfırla"
              busy={action.busy}
              onSubmit={(reason) => void post('reset-nickname', 'Takma ad sıfırlandı.', { reason })}
            />
          )}
        </div>
        <Feedback error={action.error} notice={action.notice} />
        {observer ? (
          granted && <Feedback notice={GRANTED_NOTICE} />
        ) : (
          <GrantObserver
            user={user}
            onGranted={() => {
              setGranted(true);
              onObserversChanged();
            }}
          />
        )}

        <details className="admin-danger-zone">
          <summary>Kullanıcıyı sil</summary>
          <p className="admin-muted">
            Hesap, katılımcı kaydı ve eşleşmeleri kalıcı olarak silinir. Onaylamak için e-posta adresini yaz.
          </p>
          <div className="admin-inline-form">
            <input
              aria-label="Silmeyi onaylamak için e-posta"
              value={confirmDelete}
              onChange={(event) => setConfirmDelete(event.target.value)}
              placeholder={user.email}
            />
            <button
              type="button"
              className="admin-button admin-button--danger"
              disabled={action.busy || confirmDelete.trim() !== user.email}
              onClick={() => void remove()}
            >
              Kalıcı olarak sil
            </button>
          </div>
        </details>
      </WriteOnly>

      <JsonView value={user} label="Tüm kayıt (eşleşmeler, oturumlar)" />
    </div>
  );
}

const observerName = (observer: AdminObserver) =>
  observer.firstName || observer.lastName
    ? `${observer.firstName ?? ''} ${observer.lastName ?? ''}`.trim()
    : '—';

/** One observer row; the main admin can take the role back (`DELETE /admin/observers/:userId`). */
function ObserverRow({
  observer,
  onOpen,
  onRevoked,
}: {
  observer: AdminObserver;
  onOpen: () => void;
  onRevoked: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const action = useAction();
  const canWrite = useCanWrite();

  const revoke = async () => {
    const result = await action.run(() =>
      adminFetch(`/observers/${segment(observer.userId)}`, { method: 'DELETE' })
    );
    if (result) onRevoked();
  };

  return (
    <tr>
      <td>
        {canWrite ? (
          <button type="button" className="admin-link" onClick={onOpen}>
            {observer.email}
          </button>
        ) : (
          observer.email
        )}
      </td>
      <td>{observerName(observer)}</td>
      <td>
        <span className="admin-badges">
          {observer.active ? (
            <Badge tone="good">Etkin</Badge>
          ) : (
            <Badge tone="warn">Etkin değil (doğrulanmamış ya da askıda)</Badge>
          )}
          {observer.matchingOptOut && <Badge tone="neutral">Eşleştirmeye katılmıyor</Badge>}
        </span>
      </td>
      <td>
        {observer.grantedBy} · {formatDateTime(observer.createdAt)}
      </td>
      {canWrite && (
        <td className="admin-nowrap">
          {confirming ? (
            <span className="admin-inline-form">
              <button
                type="button"
                className="admin-button admin-button--danger"
                disabled={action.busy}
                onClick={() => void revoke()}
              >
                Evet, geri al
              </button>
              <button type="button" className="admin-button" onClick={() => setConfirming(false)}>
                Vazgeç
              </button>
            </span>
          ) : (
            <button type="button" className="admin-button" onClick={() => setConfirming(true)}>
              Yetkiyi geri al
            </button>
          )}
          <Feedback error={action.error} />
        </td>
      )}
    </tr>
  );
}

function ObserversList({
  observers,
  loading,
  error,
  onOpen,
  onChanged,
}: {
  observers: AdminObserver[];
  loading: boolean;
  error: string;
  onOpen: (userId: string) => void;
  onChanged: () => void;
}) {
  return (
    <Section title="Gözlemciler">
      <p className="admin-muted">
        Gözlemciler admin panelini kendi hesaplarıyla, şifresiz ve salt okunur açar. Yeni gözlemci, kullanıcı
        detayındaki "Gözlemci yap" ile eklenir. Yetki geri alınınca eşleştirmeye katılmama tercihi de silinir.
      </p>
      <ListState loading={loading} error={error} empty={!observers.length} />
      {observers.length > 0 && (
        <table className="admin-table">
          <thead>
            <tr>
              <th>E-posta</th>
              <th>Ad</th>
              <th>Durum</th>
              <th>Veren · tarih</th>
              <WriteOnly>
                <th aria-label="İşlemler" />
              </WriteOnly>
            </tr>
          </thead>
          <tbody>
            {observers.map((observer) => (
              <ObserverRow
                key={observer.userId}
                observer={observer}
                onOpen={() => onOpen(observer.userId)}
                onRevoked={onChanged}
              />
            ))}
          </tbody>
        </table>
      )}
    </Section>
  );
}

/**
 * `GET /admin/users` with filters, the actions on one user, and the observers. Observers see the
 * list only: a user's details (and the raw record) do not open for them.
 */
export function UsersSection({ focusUserId }: { focusUserId?: string | null }) {
  const canWrite = useCanWrite();
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [filters, setFilters] = useState<Filters>(EMPTY);
  // Opened from a report: that user's details show next to the list.
  const [picked, setSelected] = useState<string | null>(focusUserId ?? null);
  const selected = canWrite ? picked : null;
  const list = usePaged(
    (page) => adminFetch<Paged<AdminUser>>('/users', { query: { ...filters, page, pageSize: PAGE_SIZE } }),
    JSON.stringify(filters)
  );
  const observers = useLoad(() => adminFetch<{ observers: AdminObserver[] }>('/observers'));
  const observerList = observers.data?.observers ?? [];
  const set =
    <K extends keyof Filters>(key: K) =>
    (value: Filters[K]) =>
      setDraft((current) => ({ ...current, [key]: value }));

  return (
    <>
      <Section title="Kullanıcılar">
        <form
          className="admin-filters"
          onSubmit={(event) => {
            event.preventDefault();
            setFilters(draft);
          }}
        >
          <TextField label="E-posta" value={draft.email} onChange={set('email')} />
          <TextField label="Ad" value={draft.firstName} onChange={set('firstName')} />
          <TextField label="Soyad" value={draft.lastName} onChange={set('lastName')} />
          <BoolSelect label="Doğrulanmış" value={draft.emailVerified} onChange={set('emailVerified')} />
          <BoolSelect label="Askıda" value={draft.isSuspended} onChange={set('isSuspended')} />
          <BoolSelect
            label="Katılımcı"
            value={draft.hasParticipant}
            onChange={set('hasParticipant')}
            yes="Var"
            no="Yok"
          />
          <EnumSelect
            label="Bölüm"
            value={draft.department}
            options={DEPARTMENT_LABELS}
            onChange={set('department')}
          />
          <EnumSelect
            label="Cinsiyet"
            value={draft.gender}
            options={GENDER_LABELS}
            onChange={set('gender')}
          />
          <div className="admin-filters__buttons">
            <button type="submit" className="admin-button admin-button--primary">
              Ara
            </button>
            <button
              type="button"
              className="admin-button"
              onClick={() => {
                setDraft(EMPTY);
                setFilters(EMPTY);
              }}
            >
              Temizle
            </button>
          </div>
        </form>

        <div className="admin-split">
          <div>
            <ListState loading={list.loading} error={list.error} empty={!list.items.length} />
            {list.items.length > 0 && (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>E-posta</th>
                    <th>Ad</th>
                    <th>Durum</th>
                    <th>Kayıt</th>
                  </tr>
                </thead>
                <tbody>
                  {list.items.map((user) => (
                    <tr
                      key={user.id}
                      className={selected === user.id ? 'is-selected' : ''}
                      onClick={canWrite ? () => setSelected(user.id) : undefined}
                    >
                      <td>
                        {canWrite ? (
                          <button type="button" className="admin-link" onClick={() => setSelected(user.id)}>
                            {user.email}
                          </button>
                        ) : (
                          user.email
                        )}
                      </td>
                      <td>{fullName(user)}</td>
                      <td>
                        <UserBadges user={user} />
                      </td>
                      <td>{formatDateTime(user.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <Pager pagination={list.pagination} page={list.page} onPage={list.setPage} />
          </div>
          {selected && (
            <UserDetail
              key={selected}
              id={selected}
              observer={observerList.find((observer) => observer.userId === selected)}
              onChanged={() => {
                list.reload();
                // An observer's "Etkin" badge follows their verified/suspended state.
                observers.reload();
              }}
              onDeleted={() => {
                setSelected(null);
                list.reload();
                observers.reload();
              }}
              onObserversChanged={observers.reload}
            />
          )}
        </div>
      </Section>
      <ObserversList
        observers={observerList}
        loading={observers.loading}
        error={observers.error}
        onOpen={setSelected}
        onChanged={observers.reload}
      />
    </>
  );
}
