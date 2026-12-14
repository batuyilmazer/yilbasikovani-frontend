import { useState } from 'react';
import { adminFetch, segment } from '../adminApi';
import { PAGE_SIZE, formatDateTime, useAction, useLoad, usePaged } from '../hooks';
import { GAME_STATUS_NAMES } from '../labels';
import { useCanWrite } from '../role';
import {
  Badge,
  BoolSelect,
  EnumSelect,
  Feedback,
  ListState,
  Pager,
  Section,
  TextField,
  WriteOnly,
} from '../ui';
import { DrawingView } from '../../games/drawGuess/DrawingView';
import type { Drawing } from '../../games/drawGuess/types';
import type {
  AdminDrawGuess,
  AdminWordRaceGame,
  FeatureState,
  GameStatus,
  GameTopic,
  Paged,
  TopicWord,
} from '../types';
import {
  describeAdded,
  describeRemoved,
  hasAliases,
  parseWordList,
  wordListBody,
  type AddWordsResult,
} from '../wordList';

const WORDS_HINT = 'Her satıra bir kelime ya da virgülle ayır.';
const ALIASES_HINT =
  'Aynı cevabın başka yazımları için: "Elektronik ve Haberleşme Mühendisliği = EHB, Elektronik". Kısa yazımları ayrı kelime olarak ekleme; aynı cevap oyunda birden çok kez söylenebilir.';

/**
 * The fewest words a topic needs to be picked for a game (`minTopicWords` of the `game.wordRace`
 * flag). Null when unknown: still loading, failed, or an observer, who may not read the flags.
 */
function useMinTopicWords(): number | null {
  const canWrite = useCanWrite();
  const { data } = useLoad(
    () => (canWrite ? adminFetch<Paged<FeatureState>>('/features') : Promise.resolve(null)),
    String(canWrite)
  );
  const config = data?.items.find((feature) => feature.key === 'game.wordRace')?.config;
  const min = (config as { minTopicWords?: unknown } | null | undefined)?.minTopicWords;
  return typeof min === 'number' ? min : null;
}

function TopicWords({ topic, onChanged }: { topic: GameTopic; onChanged: () => void }) {
  const [text, setText] = useState('');
  const action = useAction();
  const words = usePaged(
    (page) =>
      adminFetch<Paged<TopicWord>>(`/games/topics/${segment(topic.id)}/words`, {
        query: { page, pageSize: 100 },
      }),
    topic.id
  );

  // Deleting takes plain spellings: an answer goes with its aliases, an alias goes alone.
  const withAliases = hasAliases(parseWordList(text));

  const change = async (method: 'POST' | 'DELETE') => {
    const path = `/games/topics/${segment(topic.id)}/words`;
    const result =
      method === 'POST'
        ? await action.run(
            () => adminFetch<{ result: AddWordsResult }>(path, { method, body: wordListBody(text) }),
            (response) => describeAdded(response.result)
          )
        : await action.run(
            () =>
              adminFetch<{ result: { removed?: number; aliasesRemoved?: number } }>(path, {
                method,
                body: { text },
              }),
            (response) => describeRemoved(response.result)
          );
    if (result) {
      setText('');
      words.reload();
      onChanged();
    }
  };

  return (
    <div className="admin-detail">
      <h3 className="admin-subtitle">
        {topic.name} · {topic.wordCount} kelime
        {topic.aliasCount ? `, ${topic.aliasCount} alternatif` : ''}
      </h3>
      <WriteOnly>
        <label className="admin-field">
          <span>Kelimeler ({WORDS_HINT})</span>
          <textarea
            className="admin-textarea"
            rows={4}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <p className="admin-muted">{ALIASES_HINT}</p>
        <div className="admin-actions">
          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled={action.busy || !text.trim()}
            onClick={() => void change('POST')}
          >
            Ekle
          </button>
          <button
            type="button"
            className="admin-button admin-button--danger"
            disabled={action.busy || !text.trim() || withAliases}
            onClick={() => void change('DELETE')}
          >
            Sil
          </button>
        </div>
        {withAliases && (
          <p className="admin-muted">
            Silmek için &quot;=&quot; kullanmadan yalnızca silinecek yazımları yaz.
          </p>
        )}
        <Feedback error={action.error} notice={action.notice} />
      </WriteOnly>
      <ListState loading={words.loading} error={words.error} empty={!words.items.length} />
      <p className="admin-words">
        {words.items.map((word) => (
          <span key={word.normalized} title={word.normalized}>
            {word.word}
            {word.aliases && word.aliases.length > 0 && <small> = {word.aliases.join(', ')}</small>}
          </span>
        ))}
      </p>
      <Pager pagination={words.pagination} page={words.page} onPage={words.setPage} />
    </div>
  );
}

function TopicRow({
  topic,
  minWords,
  selected,
  onSelect,
  onSaved,
}: {
  topic: GameTopic;
  minWords: number | null;
  selected: boolean;
  onSelect: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(topic.name);
  const [editing, setEditing] = useState(false);
  const action = useAction();
  const canWrite = useCanWrite();
  const patch = async (body: { name?: string; isActive?: boolean }) => {
    const result = await action.run(() =>
      adminFetch(`/games/topics/${segment(topic.id)}`, { method: 'PATCH', body })
    );
    if (result) {
      setEditing(false);
      onSaved();
    }
  };
  return (
    <tr className={selected ? 'is-selected' : ''}>
      <td>
        {editing ? (
          <form
            className="admin-inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              void patch({ name: name.trim() });
            }}
          >
            <input
              aria-label="Konu adı"
              value={name}
              maxLength={80}
              onChange={(event) => setName(event.target.value)}
            />
            <button
              type="submit"
              className="admin-button admin-button--primary"
              disabled={action.busy || !name.trim()}
            >
              Kaydet
            </button>
          </form>
        ) : (
          <button type="button" className="admin-link" onClick={onSelect}>
            {topic.name}
          </button>
        )}
        <Feedback error={action.error} />
      </td>
      <td>
        {topic.wordCount}{' '}
        {minWords !== null && topic.wordCount < minWords && (
          <Badge tone="warn">En az {minWords} gerekli</Badge>
        )}
        {topic.aliasCount ? <div className="admin-muted">+{topic.aliasCount} alternatif</div> : null}
      </td>
      <td>
        <Badge tone={topic.isActive ? 'good' : 'neutral'}>{topic.isActive ? 'Aktif' : 'Pasif'}</Badge>
      </td>
      {canWrite && (
        <td className="admin-nowrap">
          <button type="button" className="admin-button" onClick={() => setEditing((v) => !v)}>
            {editing ? 'Vazgeç' : 'Adı değiştir'}
          </button>
          <button
            type="button"
            className="admin-button"
            disabled={action.busy}
            onClick={() => void patch({ isActive: !topic.isActive })}
          >
            {topic.isActive ? 'Pasifleştir' : 'Aktifleştir'}
          </button>
        </td>
      )}
    </tr>
  );
}

function Topics() {
  const [isActive, setIsActive] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [words, setWords] = useState('');
  const create = useAction();
  const list = usePaged(
    (page) =>
      adminFetch<Paged<GameTopic>>('/games/topics', { query: { isActive, page, pageSize: PAGE_SIZE } }),
    isActive
  );
  const current = list.items.find((topic) => topic.id === selected);
  const minWords = useMinTopicWords();

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await create.run(
      () =>
        adminFetch<{ topic: GameTopic } & AddWordsResult>('/games/topics', {
          method: 'POST',
          body: { name: name.trim(), ...wordListBody(words) },
        }),
      (r) => `"${r.topic.name}" oluşturuldu: ${describeAdded(r)}`
    );
    if (result) {
      setName('');
      setWords('');
      list.reload();
    }
  };

  return (
    <Section title="Kelime yarışı konuları">
      {minWords !== null && (
        <p className="admin-muted">
          Oyunda yalnızca aktif ve en az {minWords} kelimeli konular kullanılır. Böyle bir konu yoksa kelime
          yarışı başlamaz.
        </p>
      )}
      <WriteOnly>
        <form className="admin-form" onSubmit={(event) => void add(event)}>
          <div className="admin-row">
            <TextField label="Yeni konu" value={name} maxLength={80} onChange={setName} />
          </div>
          <label className="admin-field">
            <span>İlk kelimeler (isteğe bağlı; {WORDS_HINT})</span>
            <textarea
              className="admin-textarea"
              rows={3}
              value={words}
              onChange={(event) => setWords(event.target.value)}
            />
          </label>
          <p className="admin-muted">{ALIASES_HINT}</p>
          <div>
            <button
              type="submit"
              className="admin-button admin-button--primary"
              disabled={create.busy || !name.trim()}
            >
              Konu ekle
            </button>
          </div>
          <Feedback error={create.error} notice={create.notice} />
        </form>
      </WriteOnly>
      <div className="admin-filters">
        <BoolSelect label="Durum" value={isActive} onChange={setIsActive} yes="Aktif" no="Pasif" />
      </div>
      <div className="admin-split">
        <div>
          <ListState loading={list.loading} error={list.error} empty={!list.items.length} />
          {list.items.length > 0 && (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Konu</th>
                  <th>Kelime</th>
                  <th>Durum</th>
                  <WriteOnly>
                    <th aria-label="İşlemler" />
                  </WriteOnly>
                </tr>
              </thead>
              <tbody>
                {list.items.map((topic) => (
                  <TopicRow
                    key={`${topic.id}-${topic.name}-${topic.isActive}`}
                    topic={topic}
                    minWords={minWords}
                    selected={topic.id === selected}
                    onSelect={() => setSelected(topic.id)}
                    onSaved={list.reload}
                  />
                ))}
              </tbody>
            </table>
          )}
          <Pager pagination={list.pagination} page={list.page} onPage={list.setPage} />
        </div>
        {current && <TopicWords key={current.id} topic={current} onChanged={list.reload} />}
      </div>
    </Section>
  );
}

function GameDetail({ path }: { path: string }) {
  const { data, loading, error } = useLoad(() => adminFetch<{ game: unknown }>(path), path);
  if (loading && !data) return <p className="admin-muted">Yükleniyor...</p>;
  if (error) return <p className="admin-error">{error}</p>;
  return data ? (
    <div className="admin-detail">
      <pre className="admin-pre admin-mono">{JSON.stringify(data.game, null, 2)}</pre>
    </div>
  ) : null;
}

/** Word race records: `GET /admin/games/word-race` (filters) and `GET /admin/games/word-race/:id`. */
function WordRaceRecords() {
  const kind = 'word-race';
  const [userId, setUserId] = useState('');
  const [status, setStatus] = useState<GameStatus | ''>('');
  const [selected, setSelected] = useState<string | null>(null);
  const list = usePaged(
    (page) =>
      adminFetch<Paged<AdminWordRaceGame>>(`/games/${kind}`, {
        query: { userId: userId.trim() || undefined, status, page, pageSize: PAGE_SIZE },
      }),
    `${kind}|${userId.trim()}|${status}`
  );
  return (
    <Section title="Kelime yarışı oyunları">
      <div className="admin-filters">
        <TextField label="Oyuncu (kullanıcı id)" value={userId} onChange={setUserId} />
        <EnumSelect label="Durum" value={status} options={GAME_STATUS_NAMES} onChange={setStatus} />
      </div>
      <div className="admin-split">
        <div>
          <ListState loading={list.loading} error={list.error} empty={!list.items.length} />
          {list.items.length > 0 && (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Oyun</th>
                  <th>Durum</th>
                  <th>Başlangıç</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((game) => (
                  <tr key={game.id} className={selected === game.id ? 'is-selected' : ''}>
                    <td>
                      <button type="button" className="admin-link" onClick={() => setSelected(game.id)}>
                        {`${game.topicName} · ${game.mode === 'MATCH' ? 'match' : 'yabancı'} · ${game._count?.moves ?? 0} hamle`}
                      </button>
                    </td>
                    <td>
                      {GAME_STATUS_NAMES[game.status] ?? game.status}
                      {game.endReason ? ` (${game.endReason})` : ''}
                    </td>
                    <td>{formatDateTime(game.startedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pager pagination={list.pagination} page={list.page} onPage={list.setPage} />
        </div>
        {selected && <GameDetail key={selected} path={`/games/${kind}/${selected}`} />}
      </div>
    </Section>
  );
}

function DrawGuessDetail({ id }: { id: string }) {
  const { data, loading, error } = useLoad(
    () => adminFetch<{ item: AdminDrawGuess }>(`/games/draw-guess/${segment(id)}`),
    id
  );
  if (loading && !data) return <p className="admin-muted">Yükleniyor...</p>;
  if (error) return <p className="admin-error">{error}</p>;
  if (!data) return null;
  const { item } = data;
  return (
    <div className="admin-detail">
      <DrawingView drawing={item.drawing as Drawing} label={`Çizim: ${item.answer}`} />
      <p>
        Cevap: <strong>{item.answer}</strong> · Tahmin: <strong>{item.guess ?? '–'}</strong>
        {item.isCorrect !== null && ` (${item.isCorrect ? 'doğru' : 'yanlış'})`}
      </p>
      <p className="admin-muted admin-mono">
        Çizen {item.artistId} · tahmin eden {item.guesserId} · eşleşme {item.matchId}
      </p>
    </div>
  );
}

/** Draw-guess drawings: `GET /admin/games/draw-guess` (userId, matchId) and `/:id`. */
function DrawGuessRecords() {
  const [userId, setUserId] = useState('');
  const [matchId, setMatchId] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const list = usePaged(
    (page) =>
      adminFetch<Paged<AdminDrawGuess>>('/games/draw-guess', {
        query: {
          userId: userId.trim() || undefined,
          matchId: matchId.trim() || undefined,
          page,
          pageSize: PAGE_SIZE,
        },
      }),
    `${userId.trim()}|${matchId.trim()}`
  );
  return (
    <Section title="Çiz-tahmin çizimleri">
      <div className="admin-filters">
        <TextField label="Kullanıcı id" value={userId} onChange={setUserId} />
        <TextField label="Eşleşme id" value={matchId} onChange={setMatchId} />
      </div>
      <div className="admin-split">
        <div>
          <ListState loading={list.loading} error={list.error} empty={!list.items.length} />
          {list.items.length > 0 && (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Cevap → tahmin</th>
                  <th>Tarih</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((item) => (
                  <tr key={item.id} className={selected === item.id ? 'is-selected' : ''}>
                    <td>
                      <button type="button" className="admin-link" onClick={() => setSelected(item.id)}>
                        {item.answer} → {item.guess ?? 'bekleniyor'}
                        {item.isCorrect === true ? ' ✓' : item.isCorrect === false ? ' ✗' : ''}
                      </button>
                    </td>
                    <td>{formatDateTime(item.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pager pagination={list.pagination} page={list.page} onPage={list.setPage} />
        </div>
        {selected && <DrawGuessDetail key={selected} id={selected} />}
      </div>
    </Section>
  );
}

export function GamesSection() {
  return (
    <>
      <Topics />
      <WordRaceRecords />
      <DrawGuessRecords />
    </>
  );
}
