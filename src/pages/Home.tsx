import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { requestVerificationEmail } from '../api/auth';
import { getStatus } from '../api/status';
import { type AppStatus } from '../api/types';
import { FramedButton } from '../components/ui/FramedButton';
import Countdown from '../components/Countdown';
import { Showcase } from '../components/Showcase';
import { InstallPrompt } from '../pwa/InstallPrompt';
import { useCanWrite } from '../hooks/useCanWrite';
import './Home.css';

function Home() {
  const { user, isLoading } = useAuth();
  const canWrite = useCanWrite();
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const appStatus = await getStatus();
        setStatus(appStatus);
      } catch (error) {
        console.error('Status alınamadı:', error);
      } finally {
        setStatusLoading(false);
      }
    };
    void fetchStatus();
  }, []);

  const handleSendVerificationEmail = async () => {
    setSendingEmail(true);
    setEmailError('');
    setEmailSent(false);

    try {
      await requestVerificationEmail();
      setEmailSent(true);
    } catch {
      setEmailError('E-posta gönderilemedi. Lütfen tekrar deneyin.');
    } finally {
      setSendingEmail(false);
    }
  };

  const scrollToShowcase = () => {
    const countdown = document.querySelector('.home-countdown-wrapper');
    if (countdown) {
      countdown.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (isLoading || statusLoading) {
    return <div style={{ textAlign: 'center', padding: '2rem' }}>Yükleniyor...</div>;
  }

  return (
    <>
      <div className="home-container">
        {/* Logo */}
        <div className="home-logo">
          <img src="/images/Logo.webp" width={903} height={324} alt="ITU Tree Logo" />
        </div>

        <div className="home-body">
          <div className="home-body-content">
            {/* Success Message for Verified Users in Registration Open Phase */}
            {user && user.emailVerified && status && status.currentState === 'REGISTRATION_OPEN' && (
              <div className="email-verify-success-banner">
                <div className="email-verify-content">
                  <span className="email-verify-icon">🎉</span>
                  <div className="email-verify-text">
                    <p>
                      Tebrikler! Hediye arkadaşınla eşleşmen için her şey hazır, eşleşmelerden sonra uğramayı
                      unutma!
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Matched Phase Success Message */}
            {user &&
              user.emailVerified &&
              status &&
              (status.currentState === 'MATCHED_PHASE' ||
                status.currentState === 'DELIVERY_AND_CHAT_PHASE') && (
                <div className="home-matched-section">
                  <div className="home-matched-emoji">🎁</div>
                  <img
                    src="/images/text_biriyleEslestin.webp"
                    width={1104}
                    height={696}
                    decoding="async"
                    alt="Biriyle Eşleştin!"
                    className="home-matched-image"
                  />
                </div>
              )}

            {/* Email Verification Banner */}
            {user && !user.emailVerified && (
              <div className="email-verify-banner">
                <div className="email-verify-content">
                  <span className="email-verify-icon">⚠️</span>
                  <div className="email-verify-text">
                    <strong>E-posta adresin doğrulanmadı</strong>
                    <p>
                      Eşleşebilmek için epostanı doğrula. Epostan doğrulanmadığı takdirde sisteme
                      katılamazsın.
                    </p>
                    <p>Epostası doğrulanmayan hesaplar 30 dakika sonra otomatik olarak silinir.</p>
                  </div>
                </div>
                {emailSent ? (
                  <span className="email-verify-success">
                    ✅ Doğrulama e-postası gönderildi! E-postanın ulaşması birkaç dakika sürebilir. Gelen
                    kutunu kontrol et.
                  </span>
                ) : (
                  <button
                    onClick={handleSendVerificationEmail}
                    disabled={sendingEmail || !canWrite}
                    className="email-verify-btn"
                  >
                    {sendingEmail ? 'Gönderiliyor...' : 'Doğrulama Epostası Gönder'}
                  </button>
                )}
                {emailError && <span className="email-verify-error">{emailError}</span>}
              </div>
            )}
          </div>

          <div className="home-body-bottom">
            <div className="home-nav-buttons">
              {/* Match Profile Button - Only in MATCHED_PHASE and DELIVERY_AND_CHAT_PHASE */}
              {user &&
                user.emailVerified &&
                status &&
                (status.currentState === 'MATCHED_PHASE' ||
                  status.currentState === 'DELIVERY_AND_CHAT_PHASE') && (
                  <FramedButton to="/match-profile">Arkadaşının Profili</FramedButton>
                )}
              <p className="home-profile-text">
                <Link to="/profile">Kendi Profilin</Link>
              </p>
            </div>

            {/* Scroll Indicator */}
            <button type="button" className="home-scroll-indicator" onClick={scrollToShowcase}>
              <span>
                Aşağı Kaydır{' '}
                <span className="scroll-arrow" aria-hidden="true">
                  ↓
                </span>
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Countdown Component */}
      <div className="home-countdown-wrapper">
        <Countdown />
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
