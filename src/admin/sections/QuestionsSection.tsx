import { useState } from 'react';
import { adminFetch } from '../adminApi';
import { PAGE_SIZE, formatDateTime, useAction, usePaged } from '../hooks';
import { useCanWrite } from '../role';
import { Badge, BoolSelect, Feedback, ListState, Pager, Section, WriteOnly } from '../ui';
import type { AdminQuestion, Paged } from '../types';

function QuestionRow({
  question,
  onSaved,
}: {
  question: AdminQuestion;
  onSaved: (q: AdminQuestion) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(question.text);
  const action = useAction();
  const canWrite = useCanWrite();

  const patch = async (body: { text?: string; isActive?: boolean }, notice: string) => {
    const result = await action.run(
      () => adminFetch<{ question: AdminQuestion }>(`/questions/${question.id}`, { method: 'PATCH', body }),
      notice
    );
    if (result) {
      onSaved({ ...question, ...result.question });
      setEditing(false);
    }
  };

  return (
    <tr>
      <td>
        {editing ? (
          <form
            className="admin-inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              void patch({ text: text.trim() }, 'Soru güncellendi.');
            }}
          >
            <input
              aria-label="Soru metni"
              value={text}
              maxLength={255}
              onChange={(event) => setText(event.target.value)}
            />
            <button
              type="submit"
              className="admin-button admin-button--primary"
              disabled={action.busy || !text.trim()}
            >
              Kaydet
            </button>
            <button type="button" className="admin-button" onClick={() => setEditing(false)}>
              Vazgeç
            </button>
          </form>
        ) : (
          question.text
        )}
        <Feedback error={action.error} />
      </td>
      <td>
        <Badge tone={question.isActive ? 'good' : 'neutral'}>{question.isActive ? 'Aktif' : 'Pasif'}</Badge>
      </td>
      <td>{question._count?.answers ?? '—'}</td>
      <td>{formatDateTime(question.createdAt)}</td>
      {canWrite && (
        <td className="admin-nowrap">
          {!editing && (
            <button type="button" className="admin-button" onClick={() => setEditing(true)}>
              Düzenle
            </button>
          )}
          <button
            type="button"
            className="admin-button"
            disabled={action.busy}
            onClick={() =>
              void patch(
                { isActive: !question.isActive },
                question.isActive ? 'Pasifleştirildi.' : 'Aktifleştirildi.'
              )
            }
          >
            {question.isActive ? 'Pasifleştir' : 'Aktifleştir'}
          </button>
        </td>
      )}
    </tr>
  );
}

/** Discovery questions: `GET/POST /admin/questions`, `PATCH /admin/questions/:id`. */
export function QuestionsSection() {
  const [isActive, setIsActive] = useState('');
  const [text, setText] = useState('');
  const [saved, setSaved] = useState<Record<string, AdminQuestion>>({});
  const create = useAction();
  const list = usePaged(
    (page) =>
      adminFetch<Paged<AdminQuestion>>('/questions', { query: { isActive, page, pageSize: PAGE_SIZE } }),
    isActive
  );

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await create.run(
      () => adminFetch('/questions', { method: 'POST', body: { text: text.trim() } }),
      'Soru eklendi.'
    );
    if (result) {
      setText('');
      list.reload();
    }
  };

  return (
    <Section title="Keşif soruları">
      <WriteOnly>
        <form className="admin-inline-form" onSubmit={(event) => void add(event)}>
          <input
            aria-label="Yeni soru"
            placeholder="Yeni soru (en fazla 255 karakter)"
            value={text}
            maxLength={255}
            onChange={(event) => setText(event.target.value)}
          />
          <button
            type="submit"
            className="admin-button admin-button--primary"
            disabled={create.busy || !text.trim()}
          >
            Ekle
          </button>
        </form>
        <Feedback error={create.error} notice={create.notice} />
      </WriteOnly>
      <div className="admin-filters">
        <BoolSelect label="Durum" value={isActive} onChange={setIsActive} yes="Aktif" no="Pasif" />
      </div>
      <ListState loading={list.loading} error={list.error} empty={!list.items.length} />
      {list.items.length > 0 && (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Soru</th>
              <th>Durum</th>
              <th>Cevap</th>
              <th>Eklenme</th>
              <WriteOnly>
                <th aria-label="İşlemler" />
              </WriteOnly>
            </tr>
          </thead>
          <tbody>
            {list.items.map((item) => {
              const question = saved[item.id] ?? item;
              return (
                <QuestionRow
                  key={`${question.id}-${question.text}-${question.isActive}`}
                  question={question}
                  onSaved={(next) => setSaved((current) => ({ ...current, [next.id]: next }))}
                />
              );
            })}
          </tbody>
        </table>
      )}
      <Pager pagination={list.pagination} page={list.page} onPage={list.setPage} />
    </Section>
  );
}
