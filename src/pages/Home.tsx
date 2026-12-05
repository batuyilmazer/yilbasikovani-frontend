import { useAuth } from '../contexts/useAuth';
import { useAppStatus } from '../status/useAppStatus';
import { isFeatureOpen, openMinigames } from '../status/phaseConfig';
import { getServerFeatures, subscribeServerFeatures } from '../status/serverFeatures';
import { useSyncExternalStore } from 'react';
import { NO_MATCH_MESSAGE, useHasMatch } from '../status/matchStatus';
import { FramedButton } from '../components/ui/FramedButton';
import { SolidButton } from '../components/ui/SolidButton';
import { EmailVerifiedCard, EmailVerifyCard } from '../components/EmailVerifyCard';
import Countdown from '../components/Countdown';
import { Showcase } from '../components/Showcase';
import { InstallPrompt } from '../pwa/InstallPrompt';
import { MINIGAME_FEATURES } from '../games/registry';
import { AnnouncementsButton } from '../announcements/AnnouncementsButton';
import { AdminButton } from '../admin/AdminButton';
import { useUnreadChatCount } from '../live/useUnreadChatCount';
import { UnreadPill } from '../components/UnreadPill';
import './Home.css';

function Home() {
  const { user, isLoading, isOfflineSession } = useAuth();
  // Live: re-renders when the phase changes (StatusProvider polls and times phase dates).
  const { phase, loading: statusLoading } = useAppStatus();
  // Matches are visible in these phases, but not everyone has one (LiveBridge asks the server).
  const hasMatch = useHasMatch(user?.id);
  const matchPhase = isFeatureOpen('matchProfile', phase);
  const showMatch = matchPhase && hasMatch === true;
  const showNoMatch = matchPhase && hasMatch === false;
  // New chat messages are pointed out on the way to the chat (match profile → Mesajlaş).
  const unread = useUnreadChatCount(showMatch && isFeatureOpen('chat', phase) && !isOfflineSession);
  // Games (with the match or a stranger), only while the backend has them switched on.
  const serverFeatures = useSyncExternalStore(subscribeServerFeatures, getServerFeatures);
  const games = user?.emailVerified
    ? openMinigames(phase).filter(
        ({ game }) => serverFeatures[MINIGAME_FEATURES[game.id]]?.available === true
      )
    : [];

  const scrollToShowcase = () => {
    document.getElementById('home-showcase')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (isLoading || statusLoading) {
    return <div style={{ textAlign: 'center', padding: '2rem' }}>Yükleniyor...</div>;
  }

  return (
    <>
      <div className="home-container">
        <AdminButton />
        <AnnouncementsButton />
        <div className="home-logo">
          <img src="/images/Logo.webp" width={903} height={324} alt="ITU Tree Logo" />
        </div>

        <SolidButton to="/profile" className="home-profile-button">
          Kendi Profilin
        </SolidButton>

        <div className="home-countdown">
          <Countdown />
        </div>

        <div className="home-body-content">
          {user && !user.emailVerified && <EmailVerifyCard />}

          {user?.emailVerified && phase === 'REGISTRATION_OPEN' && <EmailVerifiedCard />}

          {showMatch && (
            <div className="home-matched-section">
              <div className="home-matched-emoji" aria-hidden="true">
                🎁
              </div>
              <img
                src="/images/text_biriyleEslestin.webp"
                width={1104}
                height={696}
                decoding="async"
                alt="Biriyle Eşleştin!"
                className="home-matched-image"
              />
              <FramedButton to="/match">
                Arkadaşının Profili
                {unread > 0 && <UnreadPill count={unread} />}
              </FramedButton>
            </div>
          )}

          {games.length > 0 && (
            <div className="home-games">
              <p className="home-games-title">Oyunlar</p>
              {games.map(({ game }) => (
                <SolidButton key={game.id} to={game.path} variant="primary" block>
                  {game.title}
                </SolidButton>
              ))}
            </div>
          )}

          {showNoMatch && (
            <p className="home-no-match" role="status">
              {NO_MATCH_MESSAGE}
            </p>
          )}
        </div>

        <button type="button" className="home-scroll-indicator" onClick={scrollToShowcase}>
          <span>
            Aşağı Kaydır{' '}
            <span className="scroll-arrow" aria-hidden="true">
              ↓
            </span>
          </span>
        </button>
      </div>

      {/* Showcase Content */}
      <div id="home-showcase">
        <Showcase />
      </div>

      {/* Signed-in users get the install hint; it shows once until dismissed */}
      <InstallPrompt />

      {/* Footer */}
      <footer id="home-footer">
        <img
          src="/images/imageItuacm.webp"
          width={1069}
          height={593}
          loading="lazy"
          decoding="async"
          alt="ITU ACM"
        />
        <p>
          Coded by ITU ACM Student Chapter, with <em>la passion</em>
        </p>
      </footer>
    </>
  );
}

export default Home;
