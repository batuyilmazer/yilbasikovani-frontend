import { useCallback, useEffect, useState } from 'react';
import { ReportDialog } from '../../reports/ReportDialog';
import { describeApiError } from '../../api/errorMessages';
import { getWordRaceHistory } from './api';
import { RESULT_TITLES } from './messages';
import { reportKinds } from './reportKinds';
import type { WordRaceHistoryItem } from './types';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Finished games, newest first, with "load more". Reloads when `refreshKey` changes (a game ended). */
export function WordRaceHistory({ refreshKey }: { refreshKey: string }) {
  const [items, setItems] = useState<WordRaceHistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // The stranger game being reported, and what was already reported in this visit (`id:targetType`).
  const [reporting, setReporting] = useState<WordRaceHistoryItem | null>(null);
  const [reported, setReported] = useState<Set<string>>(() => new Set());

  const reportable = (item: WordRaceHistoryItem) =>
    reportKinds(item.opponent, (type) => reported.has(`${item.id}:${type}`));

  const load = useCallback(async (nextPage: number) => {
    setLoading(true);
    setError('');
    try {
      const response = await getWordRaceHistory(nextPage);
      setItems((current) => (nextPage === 1 ? response.items : [...current, ...response.items]));
      setTotal(response.pagination.total);
      setPage(nextPage);
    } catch (err) {
      setError(describeApiError(err, { NOT_FOUND: 'Oyun geçmişi şu anda alınamıyor.' }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1);
  }, [load, refreshKey]);

  return (
    <section className="word-race-card word-race-history" aria-labelledby="word-race-history-title">
      <h2 id="word-race-history-title" className="word-race-card__title">
        Geçmiş oyunların
      </h2>
      {error && <p className="word-race-error">{error}</p>}
      {!error && !loading && items.length === 0 && (
        <p className="word-race-muted">Henüz bitmiş bir oyunun yok.</p>
      )}
      {items.length > 0 && (
        <ul className="word-race-history__list">
          {items.map((item) => (
            <li key={item.id} className={`word-race-history__item is-${item.result.toLowerCase()}`}>
              <span className="word-race-history__result">{RESULT_TITLES[item.result]}</span>
              <span className="word-race-history__topic">{item.topic}</span>
              <span className="word-race-history__meta">
                <span className="word-race-history__opponent">
                  {'partner' in item.opponent ? "Match'inle" : `${item.opponent.nickname ?? 'Yabancı'} ile`}
                </span>{' '}
                · {item.moveCount} kelime · {formatDate(item.startedAt)}
                {'nickname' in item.opponent &&
                  (reportable(item).length === 0 ? (
                    <span className="word-race-history__reported"> · Bildirildi</span>
                  ) : (
                    <>
                      {' · '}
                      <button
                        type="button"
                        className="word-race-history__report"
                        onClick={() => setReporting(item)}
                        aria-label={`${item.opponent.nickname ?? 'Rakibi'} bildir`}
                      >
                        Bildir
                      </button>
                    </>
                  ))}
              </span>
            </li>
          ))}
        </ul>
      )}
      {loading && <p className="word-race-muted">Yükleniyor...</p>}
      {!loading && items.length < total && (
        <button type="button" className="word-race-link-button" onClick={() => void load(page + 1)}>
          Daha fazla göster
        </button>
      )}
      {reporting && (
        <ReportDialog
          isOpen
          onClose={() => setReporting(null)}
          kinds={reportable(reporting)}
          targetId={reporting.id}
          subject={'nickname' in reporting.opponent ? (reporting.opponent.nickname ?? 'Rakibin') : undefined}
          context={'nickname' in reporting.opponent ? { nickname: reporting.opponent.nickname } : undefined}
          onReported={(type) => setReported((current) => new Set(current).add(`${reporting.id}:${type}`))}
        />
      )}
    </section>
  );
}
