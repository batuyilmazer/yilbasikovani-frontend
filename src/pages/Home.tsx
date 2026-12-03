import { useAuth } from '../contexts/useAuth';
import { useAppStatus } from '../status/useAppStatus';
import { isFeatureOpen } from '../status/phaseConfig';
import { FramedButton } from '../components/ui/FramedButton';
import { SolidButton } from '../components/ui/SolidButton';
import { EmailVerifiedCard, EmailVerifyCard } from '../components/EmailVerifyCard';
import Countdown from '../components/Countdown';
import { Showcase } from '../components/Showcase';
import { InstallPrompt } from '../pwa/InstallPrompt';
import './Home.css';

function Home() {
  const { user, isLoading } = useAuth();
  // Live: re-renders when the phase changes (StatusProvider polls and times phase dates).
  const { phase, loading: statusLoading } = useAppStatus();
  const showMatch = !!user?.emailVerified && isFeatureOpen('matchProfile', phase);

  const scrollToShowcase = () => {
    document.getElementById('home-showcase')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (isLoading || statusLoading) {
    return <div style={{ textAlign: 'center', padding: '2rem' }}>Yükleniyor...</div>;
  }

  return (
    <>
      <div className="home-container">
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
              <FramedButton to="/match-profile">Arkadaşının Profili</FramedButton>
            </div>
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
