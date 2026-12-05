import { useState } from 'react';
import { adminFetch } from '../adminApi';
import { PAGE_SIZE, formatDateTime, usePaged } from '../hooks';
import { JsonView, ListState, Pager, Section, TextField } from '../ui';
import type { AuditEntry, Paged } from '../types';

/** `GET /admin/audit-log`: every admin action, newest first. */
export function AuditLogSection() {
  const [draft, setDraft] = useState({ action: '', targetType: '', targetId: '' });
  const [filters, setFilters] = useState(draft);
  const list = usePaged(
    (page) =>
      adminFetch<Paged<AuditEntry>>('/audit-log', { query: { ...filters, page, pageSize: PAGE_SIZE } }),
    JSON.stringify(filters)
  );
  const set = (key: keyof typeof draft) => (value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));
  return (
    <Section title="İşlem kaydı">
      <form
        className="admin-filters"
        onSubmit={(event) => {
          event.preventDefault();
          setFilters({
            action: draft.action.trim(),
            targetType: draft.targetType.trim(),
            targetId: draft.targetId.trim(),
          });
        }}
      >
        <TextField label="İşlem (ör. user.suspend)" value={draft.action} onChange={set('action')} />
        <TextField label="Hedef türü" value={draft.targetType} onChange={set('targetType')} />
        <TextField label="Hedef id" value={draft.targetId} onChange={set('targetId')} />
        <div className="admin-filters__buttons">
          <button type="submit" className="admin-button admin-button--primary">
            Filtrele
          </button>
        </div>
      </form>
      <ListState loading={list.loading} error={list.error} empty={!list.items.length} />
      {list.items.length > 0 && (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Zaman</th>
              <th>Admin</th>
              <th>İşlem</th>
              <th>Hedef</th>
              <th>Ayrıntı</th>
            </tr>
          </thead>
          <tbody>
            {list.items.map((entry) => (
              <tr key={entry.id}>
                <td className="admin-nowrap">{formatDateTime(entry.createdAt)}</td>
                <td>{entry.adminEmail}</td>
                <td className="admin-mono">{entry.action}</td>
                <td className="admin-mono">
                  {entry.targetType ?? '—'}
                  {entry.targetId && <div className="admin-muted">{entry.targetId}</div>}
                </td>
                <td>{entry.details != null ? <JsonView value={entry.details} label="Göster" /> : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Pager pagination={list.pagination} page={list.page} onPage={list.setPage} />
    </Section>
  );
}
