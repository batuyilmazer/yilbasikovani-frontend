import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/useAuth';
import { NO_MATCH_MESSAGE, useHasMatch } from '../../status/matchStatus';
import { useServerFeature } from '../../status/serverFeatures';
import { useAppStatus } from '../../status/useAppStatus';
import { useLiveRefresh } from '../../live/useLiveRefresh';
import { SolidButton } from '../../components/ui/SolidButton';
import { ReportDialog } from '../../reports/ReportDialog';
import { PARTNER_NAME } from '../wordRace/messages';
import { createDrawing, listDrawings, submitGuess } from './api';
import { DrawingCanvas } from './DrawingCanvas';
import { DrawingView } from './DrawingView';
import { ANSWER_MAX, drawingProblem } from './drawing';
import { clearDrawGuessNotices, useDrawGuessLive } from './drawGuessStore';
import { DRAW_GUESS_ERRORS, describeDrawGuessError } from './messages';
import type { Drawing, DrawGuessItem } from './types';
import '../wordRace/WordRace.css';
import './DrawGuess.css';

const PAGE_SIZE = 20;

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="word-race-page">
      <div className="word-race-inner">
        <Link to="/home" className="word-race-back-link">
          &lt; Geri
        </Link>
        <h1 className="word-race-title">Çiz, Tahmin Et</h1>
        {children}
      </div>
    </div>
  );
}

function Rules() {
  return (
    <section className="word-race-card" aria-labelledby="draw-guess-rules-title">
      <h2 id="draw-guess-rules-title" className="word-race-card__title">
        Nasıl oynanır?
      </h2>
      <ul className="word-race-rules">
        <li>Bir şey çiz ve ne çizdiğini yaz. {PARTNER_NAME} çizimi görür, yazdığını görmez.</li>
        <li>{PARTNER_NAME} tek bir tahmin hakkıyla ne çizdiğini bulmaya çalışır.</li>
        <li>Tahminden sonra ikiniz de cevabı ve tahmini görürsünüz. Sonra sıra yeni çizime geçer.</li>
        <li>Aynı anda bir çizimin tahmin bekleyebilir; ikiniz de istediğiniz zaman çizebilirsiniz.</li>
      </ul>
    </section>
  );
}

/**
 * Text of a revealed drawing, from this user's side. A miss is never called wrong: it only says
 * what the match wrote.
 */
function outcomeText(item: DrawGuessItem): string {
  if (item.role === 'GUESSER') {
    return item.isCorrect ? 'Doğru bildin! 🎉' : `${PARTNER_NAME} “${item.answer ?? ''}” çizmişti.`;
  }
  return item.isCorrect
    ? `${PARTNER_NAME} çizimini doğru bildi! 🎉`
    : `${PARTNER_NAME} “${item.guess ?? ''}” dedi.`;
}

function GuessCard({ item, onGuessed }: { item: DrawGuessItem; onGuessed: (item: DrawGuessItem) => void }) {
  const [guess, setGuess] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = guess.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError('');
    try {
      onGuessed(await submitGuess(item.id, trimmed));
    } catch (err) {
      setError(describeDrawGuessError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="word-race-card word-race-card--highlight" aria-labelledby={`guess-${item.id}`}>
      <h2 id={`guess-${item.id}`} className="word-race-card__title">
        {PARTNER_NAME} senin için çizdi
      </h2>
      <DrawingView drawing={item.drawing} label={"Match'inin çizimi"} />
      <form className="word-race-form" onSubmit={(event) => void send(event)}>
        <label htmlFor={`guess-input-${item.id}`} className="sr-only">
          Tahminin
        </label>
        <input
          id={`guess-input-${item.id}`}
          className={`word-race-input${error ? ' has-error' : ''}`}
          value={guess}
          onChange={(event) => setGuess(event.target.value)}
          placeholder="Ne çizmiş olabilir?"
          maxLength={ANSWER_MAX}
          autoComplete="off"
          enterKeyHint="send"
          aria-invalid={!!error}
        />
        <SolidButton type="submit" variant="primary" disabled={busy || !guess.trim()}>
          Tahmin et
        </SolidButton>
      </form>
      <p className="word-race-muted">Tek tahmin hakkın var.</p>
      {error && (
        <p className="word-race-error" role="alert">
          {error}
        </p>
      )}
      {reported ? (
        <p className="word-race-muted">Bildirimin alındı.</p>
      ) : (
        <button type="button" className="word-race-link-button" onClick={() => setReporting(true)}>
          Bu çizimi bildir
        </button>
      )}
      {reporting && (
        <ReportDialog
          isOpen
          onClose={() => setReporting(false)}
          kinds="DRAW_GUESS"
          targetId={item.id}
          subject={"Match'inin çizimi"}
          onReported={() => setReported(true)}
        />
      )}
    </section>
  );
}

function DrawCard({ onCreated }: { onCreated: (item: DrawGuessItem) => void }) {
  const [drawing, setDrawing] = useState<Drawing>({ strokes: [] });
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = drawingProblem(drawing) ?? (answer.trim() ? null : 'Ne çizdiğini yaz.');
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const item = await createDrawing(answer.trim(), drawing);
      setDrawing({ strokes: [] });
      setAnswer('');
      onCreated(item);
    } catch (err) {
      setError(describeDrawGuessError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="word-race-card" aria-labelledby="draw-guess-draw-title">
      <h2 id="draw-guess-draw-title" className="word-race-card__title">
        {PARTNER_NAME} için çiz
      </h2>
      <form className="draw-guess-form" onSubmit={(event) => void send(event)}>
        <DrawingCanvas drawing={drawing} onChange={setDrawing} disabled={busy} />
        <label htmlFor="draw-guess-answer" className="draw-guess-label">
          Ne çizdin? <span className="word-race-muted">({PARTNER_NAME} tahmin edene kadar görmez)</span>
        </label>
        <input
          id="draw-guess-answer"
          className="word-race-input"
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          placeholder="ör. kardan adam"
          maxLength={ANSWER_MAX}
          autoComplete="off"
          enterKeyHint="send"
        />
        {error && (
          <p className="word-race-error" role="alert">
            {error}
          </p>
        )}
        <SolidButton type="submit" variant="primary" disabled={busy}>
          {busy ? 'Gönderiliyor...' : "Match'ine gönder"}
        </SolidButton>
      </form>
    </section>
  );
}

function WaitingCard({ item }: { item: DrawGuessItem }) {
  return (
    <section className="word-race-card word-race-card--centered" aria-labelledby="draw-guess-waiting-title">
      <h2 id="draw-guess-waiting-title" className="word-race-card__title">
        Tahmin bekleniyor
      </h2>
      <DrawingView drawing={item.drawing} label="Gönderdiğin çizim" small />
      <p className="word-race-muted">
        “{item.answer}” çizdin. {PARTNER_NAME} tahmin edince haber vereceğiz; o zamana kadar yeni çizim
        gönderemezsin.
      </p>
    </section>
  );
}

function HistoryItem({ item }: { item: DrawGuessItem }) {
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);
  const mine = item.role === 'ARTIST';
  return (
    <li className={`draw-guess-history__item${item.isCorrect ? ' is-correct' : ''}`}>
      <DrawingView drawing={item.drawing} label={mine ? 'Senin çizimin' : "Match'inin çizimi"} small />
      <div className="draw-guess-history__text">
        <p className="draw-guess-history__who">{mine ? 'Sen çizdin' : `${PARTNER_NAME} çizdi`}</p>
        <p>
          Cevap: <strong>{item.answer}</strong>
        </p>
        <p>
          Tahmin: <strong>{item.guess}</strong>
          {item.isCorrect && ' ✓'}
        </p>
        {reported ? (
          <p className="word-race-muted">Bildirimin alındı.</p>
        ) : (
          <button type="button" className="word-race-link-button" onClick={() => setReporting(true)}>
            Bildir
          </button>
        )}
      </div>
      {reporting && (
        <ReportDialog
          isOpen
          onClose={() => setReporting(false)}
          kinds="DRAW_GUESS"
          targetId={item.id}
          subject={mine ? "Match'inin tahmini" : "Match'inin çizimi"}
          onReported={() => setReported(true)}
        />
      )}
    </li>
  );
}

function DrawGuessPage() {
  const { user, isOfflineSession } = useAuth();
  const { loading: statusLoading } = useAppStatus();
  const feature = useServerFeature('game.drawGuess');
  const hasMatch = useHasMatch(user?.id);
  const live = useDrawGuessLive();
  const [items, setItems] = useState<DrawGuessItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loadError, setLoadError] = useState('');
  const [outcome, setOutcome] = useState<DrawGuessItem | null>(null);
  const enabled = feature?.available === true && !isOfflineSession && hasMatch === true;

  const reload = async () => {
    try {
      const response = await listDrawings(1, PAGE_SIZE * pages);
      setItems(response.items);
      setTotal(response.pagination.total);
      setLoadError('');
    } catch (err) {
      setLoadError(describeDrawGuessError(err));
    }
  };

  // First load, every live event (new drawing, guess, reconnect) and "more".
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    listDrawings(1, PAGE_SIZE * pages)
      .then((response) => {
        if (cancelled) return;
        setItems(response.items);
        setTotal(response.pagination.total);
        setLoadError('');
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(describeDrawGuessError(err));
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, live.version, pages]);
  useLiveRefresh(reload, { enabled, events: ['drawGuess', 'match'] });

  // A new drawing shows up in the list, so its toast is not needed. The match's guess of this
  // user's drawing is the banner until dismissed (or the page is left).
  useEffect(() => {
    if (live.incoming) clearDrawGuessNotices('incoming');
  }, [live.incoming]);
  useEffect(() => () => clearDrawGuessNotices(), []);
  const banner = outcome ?? live.revealed;
  const dismissBanner = () => {
    setOutcome(null);
    clearDrawGuessNotices('revealed');
  };

  if (statusLoading || feature === undefined) {
    return (
      <Shell>
        <p className="word-race-muted">Yükleniyor...</p>
      </Shell>
    );
  }
  if (!feature.available) {
    return (
      <Shell>
        <p className="word-race-notice">{DRAW_GUESS_ERRORS[feature.code ?? 'FEATURE_DISABLED']}</p>
      </Shell>
    );
  }
  if (isOfflineSession) {
    return (
      <Shell>
        <p className="word-race-notice">Oynamak için internet bağlantısı gerekiyor.</p>
      </Shell>
    );
  }
  if (hasMatch === false) {
    return (
      <Shell>
        <p className="word-race-notice">{NO_MATCH_MESSAGE}</p>
      </Shell>
    );
  }

  const replace = (item: DrawGuessItem) =>
    setItems((current) => {
      const rest = (current ?? []).filter((other) => other.id !== item.id);
      return [item, ...rest].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });

  // Oldest first: the match may have sent one while the user was away.
  const toGuess = (items ?? []).filter((item) => item.role === 'GUESSER' && item.status === 'WAITING_GUESS');
  const myPending = (items ?? []).find((item) => item.role === 'ARTIST' && item.status === 'WAITING_GUESS');
  const history = (items ?? []).filter((item) => item.status === 'REVEALED');
  const nextToGuess = toGuess[toGuess.length - 1];

  return (
    <Shell>
      {loadError && (
        <p className="word-race-error" role="alert">
          {loadError}
        </p>
      )}
      {banner && (
        <section
          className={`word-race-card word-race-result ${banner.isCorrect ? 'is-win' : 'is-loss'}`}
          role="status"
        >
          <p className="word-race-result__title">{outcomeText(banner)}</p>
          <div className="word-race-actions">
            <SolidButton variant="outline" onClick={dismissBanner}>
              Tamam
            </SolidButton>
          </div>
        </section>
      )}
      {items === null && !loadError ? (
        <p className="word-race-muted">Yükleniyor...</p>
      ) : (
        <>
          {nextToGuess && (
            <GuessCard
              key={nextToGuess.id}
              item={nextToGuess}
              onGuessed={(item) => {
                replace(item);
                setOutcome(item);
              }}
            />
          )}
          {myPending ? (
            <WaitingCard item={myPending} />
          ) : (
            <DrawCard
              onCreated={(item) => {
                replace(item);
                dismissBanner();
              }}
            />
          )}
          <Rules />
          {history.length > 0 && (
            <section className="word-race-card" aria-labelledby="draw-guess-history-title">
              <h2 id="draw-guess-history-title" className="word-race-card__title">
                Geçmiş
              </h2>
              <ul className="draw-guess-history">
                {history.map((item) => (
                  <HistoryItem key={item.id} item={item} />
                ))}
              </ul>
              {total > (items?.length ?? 0) && (
                <SolidButton variant="outline" onClick={() => setPages((count) => count + 1)}>
                  Daha fazla
                </SolidButton>
              )}
            </section>
          )}
        </>
      )}
    </Shell>
  );
}

export default DrawGuessPage;
