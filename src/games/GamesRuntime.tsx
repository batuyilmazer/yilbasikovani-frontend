import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { connectGames, disconnectGames } from './gamesSocket';
import { PARTNER_NAME, describeWordRaceError } from './wordRace/messages';
import { acceptInvite, declineInvite, onWordRaceStart, useWordRace } from './wordRace/wordRaceStore';
import { WORD_RACE_PATH } from './registry';
import '../pwa/pwa.css';

/**
 * Mounted by GamesBridge while the user can play: keeps the `/games` socket open, shows the
 * partner's invite on every page and opens the game page when a game starts.
 * Split from GamesBridge so socket.io-client stays out of the main chunk.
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

  const { incoming, game } = useWordRace();
  if (onGamePage || !incoming || game) return null;
  return <InviteToast inviteId={incoming.inviteId} />;
}

function InviteToast({ inviteId }: { inviteId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const answer = async (accept: boolean) => {
    setBusy(true);
    const result = accept ? await acceptInvite(inviteId) : await declineInvite(inviteId);
    setBusy(false);
    if (!result.ok) setError(describeWordRaceError(result.code));
  };
  return (
    <div className="pwa-toast" role="alert">
      <p className="pwa-toast__text">{error || `${PARTNER_NAME} seni kelime yarışına çağırıyor 🏁`}</p>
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
