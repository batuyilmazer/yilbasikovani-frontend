import { useState } from 'react';
import { adminFetch, segment } from '../adminApi';
import { PAGE_SIZE, formatDateTime, isoToLocalInput, localInputToIso, useAction, usePaged } from '../hooks';
import { ANNOUNCEMENT_STATUS_NAMES, AUDIENCE_NAMES } from '../labels';
import {
  Badge,
  EnumSelect,
  Feedback,
  JsonView,
  ListState,
  Pager,
  Section,
  TextField,
  WriteOnly,
} from '../ui';
import type { AdminAnnouncement, AnnouncementStatus, Audience, Paged } from '../types';

interface Draft {
  title: string;
  body: string;
  url: string;
  inApp: boolean;
  push: boolean;
  email: boolean;
  audience: Audience | '';
  publishAt: string;
}

const EMPTY: Draft = {
  title: '',
  body: '',
  url: '',
  inApp: true,
  push: false,
  email: false,
  audience: 'ALL',
  publishAt: '',
};

const toDraft = (a: AdminAnnouncement): Draft => ({
  title: a.title,
  body: a.body,
  url: a.url ?? '',
  ...a.channels,
  audience: a.audience,
  publishAt: isoToLocalInput(a.publishAt),
});

/** Request body from the form (both create and edit). */
const toBody = (draft: Draft) => ({
  title: draft.title.trim(),
  body: draft.body.trim(),
  url: draft.url.trim() || null,
  channels: { inApp: draft.inApp, push: draft.push, email: draft.email },
  audience: draft.audience || 'ALL',
  ...(draft.publishAt ? { publishAt: localInputToIso(draft.publishAt) } : {}),
});

const urlProblem = (url: string) =>
  url.trim() && !/^\/(?!\/)\S*$/.test(url.trim())
    ? 'Bağlantı "/" ile başlayan bir uygulama içi yol olmalı (ör. /match).'
    : '';

/** Create or edit form. Editing works only for scheduled announcements (the backend refuses others). */
function AnnouncementForm({
  initial,
  editingId,
  onDone,
  onCancel,
}: {
  initial: Draft;
  editingId?: string;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [recipients, setRecipients] = useState<number | null>(null);
  const action = useAction();
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    if (key === 'audience') setRecipients(null);
  };
  const problem = urlProblem(draft.url);
  const incomplete = !draft.title.trim() || !draft.body.trim() || !!problem;

  const countRecipients = () =>
    action.run(async () => {
      const { preview } = await adminFetch<{ preview: { recipientCount: number } }>('/announcements', {
        method: 'POST',
        body: { ...toBody(draft), publishAt: undefined, dryRun: true },
      });
      setRecipients(preview.recipientCount);
    });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await action.run(
      () =>
        editingId
          ? adminFetch(`/announcements/${segment(editingId)}`, { method: 'PATCH', body: toBody(draft) })
          : adminFetch('/announcements', { method: 'POST', body: { ...toBody(draft), dryRun: false } }),
      editingId ? 'Duyuru güncellendi.' : draft.publishAt ? 'Duyuru zamanlandı.' : 'Duyuru yayınlandı.'
    );
    if (result) {
      if (!editingId) setDraft(EMPTY);
      setRecipients(null);
      onDone();
    }
  };

  return (
    <form className="admin-form" onSubmit={(event) => void submit(event)}>
      <TextField
        label="Başlık (en fazla 150)"
        value={draft.title}
        maxLength={150}
        onChange={(v) => set('title', v)}
      />
      <label className="admin-field">
        <span>Metin (en fazla 2000, düz metin; satır sonları korunur)</span>
        <textarea
          className="admin-textarea"
          rows={5}
          maxLength={2000}
          value={draft.body}
          onChange={(event) => set('body', event.target.value)}
        />
      </label>
      <TextField
        label="Bağlantı (isteğe bağlı, ör. /games/word-race)"
        value={draft.url}
        onChange={(v) => set('url', v)}
      />
      {problem && <p className="admin-error">{problem}</p>}
      <div className="admin-row">
        <fieldset className="admin-fieldset">
          <legend>Kanallar</legend>
          {(
            [
              ['inApp', 'Uygulama içi'],
              ['push', 'Push'],
              ['email', 'E-posta'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="admin-check">
              <input
                type="checkbox"
                checked={draft[key]}
                onChange={(event) => set(key, event.target.checked)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <EnumSelect
          label="Hedef kitle"
          value={draft.audience}
          options={AUDIENCE_NAMES}
          onChange={(v) => set('audience', v)}
          any={null}
        />
        <TextField
          label="Yayın zamanı (boş: hemen)"
          type="datetime-local"
          value={draft.publishAt}
          onChange={(v) => set('publishAt', v)}
        />
      </div>
      {recipients !== null && <p className="admin-notice">{recipients} kişiye ulaşacak.</p>}
      <Feedback error={action.error} notice={action.notice} />
      <div className="admin-actions">
        <button
          type="button"
          className="admin-button"
          disabled={action.busy || incomplete}
          onClick={() => void countRecipients()}
        >
          Alıcı sayısını gör
        </button>
        <button
          type="submit"
          className="admin-button admin-button--primary"
          disabled={action.busy || incomplete}
        >
          {editingId ? 'Kaydet' : draft.publishAt ? 'Zamanla' : 'Şimdi yayınla'}
        </button>
        {onCancel && (
          <button type="button" className="admin-button" onClick={onCancel}>
            Vazgeç
          </button>
        )}
      </div>
    </form>
  );
}

function AnnouncementCard({
  announcement,
  onChanged,
}: {
  announcement: AdminAnnouncement;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const action = useAction();
  const close = async (to: 'cancel' | 'archive') => {
    const result = await action.run(
      () => adminFetch(`/announcements/${segment(announcement.id)}/${to}`, { method: 'POST' }),
      to === 'cancel' ? 'İptal edildi.' : 'Arşivlendi.'
    );
    if (result) onChanged();
  };
  const { status } = announcement;
  const channels = Object.entries(announcement.channels)
    .filter(([, on]) => on)
    .map(([key]) => ({ inApp: 'uygulama içi', push: 'push', email: 'e-posta' })[key])
    .join(', ');

  return (
    <li className="admin-card">
      <div className="admin-card__header">
        <Badge tone={status === 'PUBLISHED' ? 'good' : status === 'SCHEDULED' ? 'warn' : 'neutral'}>
          {ANNOUNCEMENT_STATUS_NAMES[status]}
        </Badge>
        <strong>{announcement.title}</strong>
      </div>
      <p className="admin-muted">
        {AUDIENCE_NAMES[announcement.audience]} · {channels} ·{' '}
        {status === 'SCHEDULED'
          ? `yayın: ${formatDateTime(announcement.publishAt)}`
          : `yayınlandı: ${formatDateTime(announcement.publishedAt)}`}
        {announcement.recipientCount != null && ` · ${announcement.recipientCount} alıcı`}
      </p>
      {editing ? (
        <AnnouncementForm
          initial={toDraft(announcement)}
          editingId={announcement.id}
          onDone={() => {
            setEditing(false);
            onChanged();
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <p className="admin-pre">{announcement.body}</p>
          {announcement.url && <p className="admin-muted">Bağlantı: {announcement.url}</p>}
        </>
      )}
      <WriteOnly>
        <div className="admin-actions">
          {status === 'SCHEDULED' && !editing && (
            <>
              <button type="button" className="admin-button" onClick={() => setEditing(true)}>
                Düzenle
              </button>
              <button
                type="button"
                className="admin-button admin-button--danger"
                disabled={action.busy}
                onClick={() => void close('cancel')}
              >
                İptal et
              </button>
            </>
          )}
          {status === 'PUBLISHED' && (
            <button
              type="button"
              className="admin-button"
              disabled={action.busy}
              onClick={() => void close('archive')}
            >
              Arşivle (kullanıcılardan gizle)
            </button>
          )}
        </div>
        <Feedback error={action.error} notice={action.notice} />
      </WriteOnly>
      <JsonView value={announcement} />
    </li>
  );
}

/** `/admin/announcements`: create (with a recipient count), list by status, edit, cancel, archive. */
export function AnnouncementsSection() {
  const [status, setStatus] = useState<AnnouncementStatus | ''>('');
  const list = usePaged(
    (page) =>
      adminFetch<Paged<AdminAnnouncement>>('/announcements', {
        query: { status, page, pageSize: PAGE_SIZE },
      }),
    status
  );
  return (
    <>
      <WriteOnly>
        <Section title="Yeni duyuru">
          <AnnouncementForm initial={EMPTY} onDone={list.reload} />
        </Section>
      </WriteOnly>
      <Section title="Duyurular">
        <div className="admin-filters">
          <EnumSelect label="Durum" value={status} options={ANNOUNCEMENT_STATUS_NAMES} onChange={setStatus} />
        </div>
        <ListState loading={list.loading} error={list.error} empty={!list.items.length} />
        <ul className="admin-list">
          {list.items.map((announcement) => (
            <AnnouncementCard
              key={`${announcement.id}-${announcement.status}-${announcement.publishAt}`}
              announcement={announcement}
              onChanged={list.reload}
            />
          ))}
        </ul>
        <Pager pagination={list.pagination} page={list.page} onPage={list.setPage} />
      </Section>
    </>
  );
}
