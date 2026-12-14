import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/useAuth';
import { NO_MATCH_MESSAGE, useHasMatch } from '../../status/matchStatus';
import { useServerFeature } from '../../status/serverFeatures';
import { useAppStatus } from '../../status/useAppStatus';
import { secondsUntil, useNow } from '../../hooks/useNow';
import { ReportDialog } from '../../reports/ReportDialog';
import type { ReportTargetType } from '../../reports/reports';
import { reportKinds } from './reportKinds';
import { SolidButton } from '../../components/ui/SolidButton';
import { Modal } from '../../components/ui/Modal';
import { useGamesConnection } from '../gamesSocket';
import { WordRaceBar } from './WordRaceBar';
import { WordRaceChat } from './WordRaceChat';
import { WordRaceHistory } from './WordRaceHistory';
import { NicknameDialog } from '../../nickname/NicknameDialog';
import {
  PARTNER_NAME,
  RESULT_TITLES,
  WORD_RACE_ERRORS,
  describeEnd,
  describeInviteError,
  describeWordRaceError,
  opponentWords,
} from './messages';
import {
  acceptInvite,
  cancelInvite,
  declineInvite,
  dismissResult,
  forfeit,
  invitePartner,
  isWrongWord,
  joinQueue,
  leaveQueue,
  submitWord,
  useWordRace,
  type WordRaceGame,
  type WordRaceSnapshot,
} from './wordRaceStore';
import { useVisibleHeight } from './useVisibleHeight';
import './WordRace.css';

const MAX_WORD_LENGTH = 60;

/** `playing` turns the page into a fixed chat screen: only the conversation scrolls. */
function Shell({ playing = false, children }: { playing?: boolean; children: React.ReactNode }) {
  const pageRef = useRef<HTMLDivElement>(null);
  useVisibleHeight(pageRef, playing);
  return (
    <div ref={pageRef} className={`word-race-page${playing ? ' word-race-page--playing' : ''}`}>
      <div className="word-race-inner">
        <Link to="/home" className="word-race-back-link">
          &lt; Geri
        </Link>
        <h1 className="word-race-title">Kelime Yarışı</h1>
        {children}
      </div>
    </div>
  );
}

function Rules() {
  return (
    <section className="word-race-card" aria-labelledby="word-race-rules-title">
      <h2 id="word-race-rules-title" className="word-race-card__title">
        Nasıl oynanır?
      </h2>
      <ul className="word-race-rules">
        <li>
          Match'inle ya da rastgele bir yabancıyla karşı karşıya oynarsın. İkinize bir konu verilir (ör.
          “Meyveler”).
        </li>
        <li>Sıra kimdeyse ortadaki hediye onun tarafına doğru kayar.</li>
        <li>Konuya uyan, daha önce söylenmemiş bir kelime yaz: sıra karşıya geçer ve hediye geri döner.</li>
        <li>Her kelimeden sonra hediye biraz hızlanır. Hediye kimin tarafına ulaşırsa o kaybeder.</li>
      </ul>
    </section>
  );
}

function IncomingInvite({ invite, now }: { invite: NonNullable<WordRaceSnapshot['incoming']>; now: number }) {
  const [busy, setBusy] = useState(false);
  // No error here: the invite closes with the answer, so a refusal is shown by the lobby (startError).
  const answer = async (accept: boolean) => {
    setBusy(true);
    await (accept ? acceptInvite(invite.inviteId) : declineInvite(invite.inviteId));
    setBusy(false);
  };
  return (
    <section className="word-race-card word-race-card--highlight" role="alert">
      <h2 className="word-race-card__title">{PARTNER_NAME} seni yarışa çağırıyor!</h2>
      <p className="word-race-muted">Davet {secondsUntil(invite.expiresAt, now)} saniye içinde düşecek.</p>
      <div className="word-race-actions">
        <SolidButton variant="outline" onClick={() => void answer(false)} disabled={busy}>
          Reddet
        </SolidButton>
        <SolidButton variant="primary" onClick={() => void answer(true)} disabled={busy}>
          Kabul et
        </SolidButton>
      </div>
    </section>
  );
}

/** The stranger queue: joining asks for a nickname first if there is none (NICKNAME_REQUIRED). */
function StrangerCard({ race, now }: { race: WordRaceSnapshot; now: number }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [askNickname, setAskNickname] = useState(false);

  const join = async () => {
    setBusy(true);
    setError('');
    const result = await joinQueue();
    setBusy(false);
    if (result.ok) return;
    if (result.code === 'NICKNAME_REQUIRED') setAskNickname(true);
    else setError(describeWordRaceError(result.code));
  };

  return (
    <section className="word-race-card word-race-card--centered" aria-labelledby="word-race-stranger-title">
      <h2 id="word-race-stranger-title" className="word-race-card__title">
        Yabancıyla oyna
      </h2>
      {race.queued ? (
        <>
          <p className="word-race-waiting" role="status">
            <span className="word-race-spinner" aria-hidden="true" /> Rakip aranıyor…
            {race.queueExpiresAt && <strong>{secondsUntil(race.queueExpiresAt, now)} sn</strong>}
          </p>
          <SolidButton variant="outline" onClick={() => void leaveQueue()}>
            Aramayı bırak
          </SolidButton>
        </>
      ) : (
        <>
          {race.queueOutcome === 'dropped' && (
            <p className="word-race-notice">Bağlantın koptuğu için aramadan çıktın. Tekrar dene.</p>
          )}
          {race.queueOutcome === 'timeout' && (
            <p className="word-race-notice">Şu an rakip bulunamadı. Biraz sonra tekrar dene.</p>
          )}
          <p className="word-race-muted">
            Rastgele bir oyuncuyla eşleş.{' '}
            {user?.nickname ? (
              <>
                Takma adınla görünürsün: <strong>{user.nickname}</strong>
              </>
            ) : (
              'Gerçek adın yerine seçeceğin takma ad görünür.'
            )}
          </p>
          <SolidButton variant="primary" onClick={() => void join()} disabled={busy || !!race.outgoing}>
            Rakip bul
          </SolidButton>
        </>
      )}
      {error && <p className="word-race-error">{error}</p>}
      <NicknameDialog
        isOpen={askNickname}
        onClose={() => setAskNickname(false)}
        onSaved={() => {
          setAskNickname(false);
          void join();
        }}
      />
    </section>
  );
}

function MatchCard({ race, now }: { race: WordRaceSnapshot; now: number }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const invite = async () => {
    setBusy(true);
    setError('');
    const result = await invitePartner();
    setBusy(false);
    if (!result.ok) setError(describeInviteError(result));
  };
  const cancel = async () => {
    setBusy(true);
    setError('');
    const result = await cancelInvite();
    setBusy(false);
    if (!result.ok) setError(describeWordRaceError(result.code));
  };

  return (
    <section className="word-race-card word-race-card--centered" aria-labelledby="word-race-match-title">
      <h2 id="word-race-match-title" className="word-race-card__title">
        Match'inle oyna
      </h2>
      {race.outgoing ? (
        <>
          <p className="word-race-waiting" role="status">
            Match'inin cevabı bekleniyor… <strong>{secondsUntil(race.outgoing.expiresAt, now)} sn</strong>
          </p>
          <SolidButton variant="outline" onClick={() => void cancel()} disabled={busy}>
            Daveti geri çek
          </SolidButton>
        </>
      ) : (
        <>
          {race.outgoingOutcome === 'declined' && (
            <p className="word-race-notice">{PARTNER_NAME} şu an oynayamıyor, daveti reddetti.</p>
          )}
          {race.outgoingOutcome === 'expired' && (
            <p className="word-race-notice">{PARTNER_NAME} davete zamanında cevap vermedi.</p>
          )}
          <SolidButton
            variant="primary"
            onClick={() => void invite()}
            disabled={busy || !!race.incoming || race.queued}
          >
            Match'ine meydan oku
          </SolidButton>
          <p className="word-race-muted">{PARTNER_NAME} uygulamada değilse bildirim olarak gider.</p>
        </>
      )}
      {error && <p className="word-race-error">{error}</p>}
    </section>
  );
}

function Lobby({ race, now, hasMatch }: { race: WordRaceSnapshot; now: number; hasMatch: boolean }) {
  return (
    <>
      {race.lostTrack && (
        <p className="word-race-notice" role="status">
          Bağlantın koptuğu sırada oyun bitti. Sonucu aşağıdaki geçmişte görebilirsin.
        </p>
      )}
      {race.startError && (
        <p className="word-race-notice" role="alert">
          {describeWordRaceError(race.startError)}
        </p>
      )}
      {race.incoming && <IncomingInvite invite={race.incoming} now={now} />}
      {hasMatch && <MatchCard race={race} now={now} />}
      <StrangerCard race={race} now={now} />
    </>
  );
}

function Game({
  game,
  partnerAway,
  now,
}: {
  game: WordRaceGame;
  partnerAway: WordRaceSnapshot['partnerAway'];
  now: number;
}) {
  const [word, setWord] = useState('');
  // An error belongs to the move it was made at; it disappears once the turn moves on.
  const [failure, setFailure] = useState<{ text: string; atMove: number } | null>(null);
  const error = failure?.atMove === game.moves.length ? failure.text : '';
  const setError = (text: string) => setFailure(text ? { text, atMove: game.moves.length } : null);
  const [sending, setSending] = useState(false);
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const yourTurn = game.motion.turn === game.you;
  const opponent = opponentWords(game.opponent);
  // Countdown before the first turn: the bar stands still and words are refused until then.
  const countdown = secondsUntil(game.startsAt, now);
  const started = countdown === 0;

  // Focus the input when the turn comes back.
  useEffect(() => {
    if (yourTurn) inputRef.current?.focus();
  }, [yourTurn, game.moves.length]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = word.trim();
    if (!trimmed || sending || !yourTurn || !started) return;
    // Within the tap on the button, so phones keep the keyboard open for the next word.
    inputRef.current?.focus();
    setSending(true);
    const result = await submitWord(trimmed);
    setSending(false);
    if (result.ok) {
      setWord('');
      setError('');
      return;
    }
    setError(describeWordRaceError(result.code));
    // A wrong word is already in the conversation; after any other refusal it can be sent again.
    if (isWrongWord(result.code)) setWord('');
    else inputRef.current?.select();
  };

  return (
    <>
      <button type="button" className="word-race-forfeit" onClick={() => setConfirmForfeit(true)}>
        Çekil
      </button>
      <WordRaceBar motion={game.motion} you={game.you} deadline={game.deadline} opponent={opponent} />
      <p className="word-race-card word-race-topic">
        <span className="word-race-topic__label">Konu</span>
        <strong>{game.topic}</strong>
      </p>
      {partnerAway && (
        <p className="word-race-notice" role="status">
          {opponent.subject} bağlantısını kaybetti. {secondsUntil(partnerAway.until, now)} saniye içinde
          dönmezse sen kazanırsın.
        </p>
      )}
      {!started && (
        <p className="word-race-countdown" role="status" aria-live="assertive">
          <span className="word-race-countdown__number">{countdown}</span>
          {yourTurn ? 'İlk sıra sende!' : `İlk sıra ${opponent.locative}.`}
        </p>
      )}

      <WordRaceChat
        moves={game.moves}
        misses={game.misses}
        typed={game.typed}
        you={game.you}
        opponent={opponent}
      />

      {error && (
        <p id="word-race-input-error" className="word-race-error" role="alert">
          {error}
        </p>
      )}
      <form className="word-race-form" onSubmit={(event) => void send(event)}>
        <label htmlFor="word-race-input" className="sr-only">
          Kelimen
        </label>
        {/* Never disabled: that would close the phone's keyboard on every turn. */}
        <input
          id="word-race-input"
          ref={inputRef}
          className={`word-race-input${error ? ' has-error' : ''}`}
          value={word}
          onChange={(event) => {
            setWord(event.target.value);
            if (error) setError('');
          }}
          placeholder={yourTurn ? 'Bir kelime yaz' : `${opponent.subject} düşünüyor…`}
          maxLength={MAX_WORD_LENGTH}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          aria-invalid={!!error}
          aria-describedby={error ? 'word-race-input-error' : undefined}
        />
        <SolidButton
          type="submit"
          variant="primary"
          disabled={!yourTurn || !started || sending || !word.trim()}
        >
          Gönder
        </SolidButton>
      </form>

      <Modal
        isOpen={confirmForfeit}
        onClose={() => setConfirmForfeit(false)}
        title="Oyundan çekil?"
        tone="gold"
      >
        <p>Çekilirsen bu oyunu kaybetmiş sayılırsın.</p>
        <div className="word-race-actions">
          <SolidButton variant="outline" onClick={() => setConfirmForfeit(false)}>
            Devam et
          </SolidButton>
          <SolidButton
            variant="danger"
            onClick={() => {
              setConfirmForfeit(false);
              void forfeit();
            }}
          >
            Çekil
          </SolidButton>
        </div>
      </Modal>
    </>
  );
}

function Result({ result }: { result: NonNullable<WordRaceSnapshot['result']> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState<readonly ReportTargetType[]>([]);
  const opponent = opponentWords(result.opponent);
  const withStranger = !('partner' in result.opponent);
  const reportable = reportKinds(result.opponent, (type) => reported.includes(type));
  const endReason = describeEnd(result.reason, result.result, opponent);
  // Again with the same kind of opponent: the match by invite, a stranger through the queue.
  const playAgain = async () => {
    setBusy(true);
    setError('');
    const outcome = withStranger ? await joinQueue() : await invitePartner();
    setBusy(false);
    if (!outcome.ok)
      setError(withStranger ? describeWordRaceError(outcome.code) : describeInviteError(outcome));
  };
  return (
    <>
      <section className={`word-race-card word-race-result is-${result.result.toLowerCase()}`} role="status">
        <h2 className="word-race-result__title">{RESULT_TITLES[result.result]}</h2>
        {withStranger && result.opponent && 'nickname' in result.opponent && result.opponent.nickname && (
          <p className="word-race-muted">Rakibin: {result.opponent.nickname}</p>
        )}
        {endReason && <p>{endReason}</p>}
        {result.topic && (
          <p className="word-race-muted">
            Konu: {result.topic} · {result.moves.length} kelime
          </p>
        )}
        <WordRaceChat
          moves={result.moves}
          misses={result.misses}
          typed={result.typed}
          you={result.you}
          opponent={opponent}
        />
        {reported.length > 0 && <p className="word-race-muted">Bildirimin alındı.</p>}
        {reportable.length > 0 && (
          <button type="button" className="word-race-link-button" onClick={() => setReporting(true)}>
            {reported.length > 0
              ? 'Başka bir şey bildir'
              : withStranger
                ? 'Rakibini bildir'
                : "Match'ini bildir"}
          </button>
        )}
        {reporting && (
          <ReportDialog
            isOpen
            onClose={() => setReporting(false)}
            kinds={reportable}
            targetId={result.gameId}
            subject={opponent.label}
            context={'nickname' in result.opponent ? { nickname: result.opponent.nickname } : undefined}
            onReported={(type) => setReported((current) => [...current, type])}
          />
        )}
      </section>
      {error && <p className="word-race-error">{error}</p>}
      <div className="word-race-actions">
        <SolidButton variant="outline" onClick={dismissResult}>
          Lobiye dön
        </SolidButton>
        <SolidButton variant="primary" onClick={() => void playAgain()} disabled={busy}>
          {withStranger ? 'Yeni rakip bul' : 'Tekrar oyna'}
        </SolidButton>
      </div>
    </>
  );
}

function WordRacePage() {
  const { user, isOfflineSession } = useAuth();
  const { loading: statusLoading } = useAppStatus();
  const feature = useServerFeature('game.wordRace');
  const hasMatch = useHasMatch(user?.id);
  const connection = useGamesConnection();
  const race = useWordRace();
  // While a game runs the clock also drives the countdown before the first turn.
  const ticking = !!(race.incoming || race.outgoing || race.partnerAway || race.queueExpiresAt || race.game);
  const now = useNow(250, ticking);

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
        <p className="word-race-notice">{WORD_RACE_ERRORS[feature.code ?? 'FEATURE_DISABLED']}</p>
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
  if (connection.status === 'refused') {
    return (
      <Shell>
        <p className="word-race-error">{describeWordRaceError(connection.code)}</p>
      </Shell>
    );
  }

  const connected = connection.status === 'connected';

  return (
    <Shell playing={!!race.game}>
      {!connected && (
        <p className="word-race-muted" role="status">
          Oyun sunucusuna bağlanılıyor...
        </p>
      )}
      {hasMatch === false && !race.game && <p className="word-race-muted">{NO_MATCH_MESSAGE}</p>}
      {race.game ? (
        <Game game={race.game} partnerAway={race.partnerAway} now={now} />
      ) : race.result && !race.queued ? (
        <Result result={race.result} />
      ) : (
        <>
          {connected && <Lobby race={race} now={now} hasMatch={hasMatch === true} />}
          <Rules />
        </>
      )}
      {!race.game && <WordRaceHistory refreshKey={race.result?.gameId ?? 'lobby'} />}
    </Shell>
  );
}

export default WordRacePage;
