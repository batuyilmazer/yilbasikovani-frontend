import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { connectGames, disconnectGames } from './gamesSocket';
import { PARTNER_NAME, describeWordRaceError } from './wordRace/messages';
import {
  acceptInvite,
  declineInvite,
  dismissStartError,
  onWordRaceStart,
  useWordRace,
} from './wordRace/wordRaceStore';
import { clearDrawGuessNotices, useDrawGuessLive } from './drawGuess/drawGuessStore';
import { DRAW_GUESS_PATH, WORD_RACE_PATH } from './registry';
import '../pwa/pwa.css';

/**
 * Mounted by GamesBridge while the user can play: keeps the `/games` socket open, shows the
 * partner's word race invite and new drawings on every page, and opens the word race when a
 * game starts. Split from GamesBridge so socket.io-client stays out of the main chunk.
 */
export default function GamesRuntime() {
  useEffect(() => {
    connectGames();
    return () => disconnectGames();
  }, []);

  const navigate = useNavigate();
  const { pathname } = useLocation();
  const onGamePage = pathname === WORD_RACE_PATH;

  // A game started (the partner accepted, or this device accepted elsewhere): the bar is
  // already moving, so go to the game.
  useEffect(
    () =>
      onWordRaceStart(() => {
        if (window.location.pathname !== WORD_RACE_PATH) void navigate(WORD_RACE_PATH);
      }),
    [navigate]
  );

  // The game page shows a failed start itself; do not repeat it as a toast after leaving the page.
  useEffect(() => {
    if (onGamePage) return dismissStartError;
  }, [onGamePage]);

  const { incoming, startError, game } = useWordRace();
  const drawGuess = useDrawGuessLive();
  if (game) return null;
  // The invite is time-limited, so it goes first.
  if (incoming && !onGamePage) return <InviteToast inviteId={incoming.inviteId} />;
  if (startError && !onGamePage) return <StartErrorToast code={startError} />;
  if ((drawGuess.incoming || drawGuess.revealed) && pathname !== DRAW_GUESS_PATH) {
    return (
      <DrawGuessToast
        text={
          drawGuess.incoming
            ? `${PARTNER_NAME} senin için bir şey çizdi 🎨`
            : `${PARTNER_NAME} çizimini tahmin etti 👀`
        }
        action={drawGuess.incoming ? 'Tahmin et' : 'Gör'}
        onOpen={() => void navigate(DRAW_GUESS_PATH)}
      />
    );
  }
  return null;
}

function DrawGuessToast({ text, action, onOpen }: { text: string; action: string; onOpen: () => void }) {
  return (
    <div className="pwa-toast" role="status">
      <p className="pwa-toast__text">{text}</p>
      <div className="pwa-toast__actions">
        <button
          type="button"
          className="pwa-toast__button pwa-toast__button--ghost"
          onClick={() => clearDrawGuessNotices()}
        >
          Sonra
        </button>
        <button type="button" className="pwa-toast__button" onClick={onOpen}>
          {action}
        </button>
      </div>
    </div>
  );
}

/** An accepted invite that did not become a game (the invite toast is gone by then). */
function StartErrorToast({ code }: { code: string }) {
  return (
    <div className="pwa-toast" role="alert">
      <p className="pwa-toast__text">{describeWordRaceError(code)}</p>
      <div className="pwa-toast__actions">
        <button type="button" className="pwa-toast__button" onClick={dismissStartError}>
          Tamam
        </button>
      </div>
    </div>
  );
}

function InviteToast({ inviteId }: { inviteId: string }) {
  const [busy, setBusy] = useState(false);
  const answer = async (accept: boolean) => {
    setBusy(true);
    await (accept ? acceptInvite(inviteId) : declineInvite(inviteId));
    setBusy(false);
  };
  return (
    <div className="pwa-toast" role="alert">
      <p className="pwa-toast__text">{`${PARTNER_NAME} seni kelime yarışına çağırıyor 🏁`}</p>
      <div className="pwa-toast__actions">
        <button
          type="button"
          className="pwa-toast__button pwa-toast__button--ghost"
          onClick={() => void answer(false)}
          disabled={busy}
        >
          Reddet
        </button>
        <button type="button" className="pwa-toast__button" onClick={() => void answer(true)} disabled={busy}>
          Oyna
        </button>
      </div>
    </div>
  );
}
