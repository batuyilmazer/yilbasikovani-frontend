import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { requestVerificationEmail } from '../api/auth';
import { getStatus, getNextPhaseInfo } from '../api/status';
import { type AppStatus, type AppState, APP_STATE_LABELS } from '../api/types';
import { FramedButton } from '../components/ui/FramedButton';
import ReactMarkdown from 'react-markdown';
import showcaseWhat from '../contents/showcase_What.md?raw';
import showcaseHow from '../contents/showcase_How.md?raw';
import showcaseExtras from '../contents/showcase_Extras.md?raw';
import './Home.css';
import './Showcase.css';

function Home() {
  const { user, isLoading } = useAuth();
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [nextPhase, setNextPhase] = useState<AppState | null>(null);
  const [targetDate, setTargetDate] = useState<Date | null>(null);
  const [countdownText, setCountdownText] = useState<string | null>(null);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const appStatus = await getStatus();
        setStatus(appStatus);

        const { nextPhase, targetDate } = getNextPhaseInfo(appStatus);
        setNextPhase(nextPhase as AppState);
        setTargetDate(targetDate);
      } catch (error) {
        console.error('Status alınamadı:', error);
      } finally {
        setStatusLoading(false);
      }
    };
    fetchStatus();
  }, []);

  useEffect(() => {
    if (!targetDate) {
      setCountdownText(null);
      return;
    }

    const updateCountdown = () => {
      const now = new Date();
      const diffMs = targetDate.getTime() - now.getTime();

      if (diffMs <= 0) {
        setCountdownText('Süre doldu');
        return;
      }

      const totalSeconds = Math.floor(diffMs / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      const text = `${days}gün ${String(hours).padStart(2, '0')}saat ${String(
        minutes
      ).padStart(2, '0')}dk ${String(seconds).padStart(2, '0')}sn`;
      setCountdownText(text);
    };

    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [targetDate]);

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
    const showcase = document.getElementById('home-showcase');
    if (showcase) {
      showcase.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (isLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '2rem' }}>
        Yükleniyor...
      </div>
    );
  }

  return (
    <>
      <div className="home-container">
        {/* Logo */}
        <div className="home-logo">
          <img src="/images/Logo.png" alt="ITU Tree Logo" />
        </div>

        <div className="home-body">
          <div className="home-body-content">
            {/* Success Message for Verified Users in Registration Open Phase */}
            {user && user.emailVerified && status && status.currentState === 'REGISTRATION_OPEN' && (
              <div className="email-verify-success-banner">
                <div className="email-verify-content">
                  <span className="email-verify-icon">🎉</span>
                  <div className="email-verify-text">
                    <p>Tebrikler! Hediye arkadaşınla eşleşmen için her şey hazır, eşleşmelerden sonra uğramayı unutma!</p>
                  </div>
                </div>
              </div>
            )}

            {/* Current State & Countdown */}
            {statusLoading && (
              <div className="home-status-skeleton-group">
                <div className="home-status home-skeleton" />
                <div className="home-countdown home-skeleton" />
              </div>
            )}

            {!statusLoading && status && (
              <>
                <div className="home-status">
                  <span className="home-status-label">Mevcut Durum:</span>
                  <span className="home-status-value">{APP_STATE_LABELS[status.currentState]}</span>
                </div>

                {nextPhase && countdownText && (
                  <div className="home-countdown">
                    <span className="home-countdown-label">
                      Sonraki Aşama: {APP_STATE_LABELS[nextPhase]}
                    </span>
                    <span className="home-countdown-value">{countdownText}</span>
                  </div>
                )}
              </>
            )}

            {/* Email Verification Banner */}
            {user && !user.emailVerified && (
              <div className="email-verify-banner">
                <div className="email-verify-content">
                  <span className="email-verify-icon">⚠️</span>
                  <div className="email-verify-text">
                    <strong>E-posta adresin doğrulanmadı</strong>
                    <p>Eşleşebilmek için epostanı doğrula. Epostan doğrulanmadığı takdirde sisteme katılamazsın.</p>
                  </div>
                </div>
                {emailSent ? (
                  <span className="email-verify-success">
                    ✅ Doğrulama e-postası gönderildi! Gelen kutunu kontrol et.
                  </span>
                ) : (
                  <button
                    onClick={handleSendVerificationEmail}
                    disabled={sendingEmail}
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
              <FramedButton to="/profile">
                Profilin
              </FramedButton>
            </div>

            {/* Scroll Indicator */}
            <div className="home-scroll-indicator" onClick={scrollToShowcase}>
              <span>Aşağı Kaydır <span className="scroll-arrow">↓</span></span>
            </div>
          </div>
        </div>
      </div>

      {/* Showcase Content */}
      <div id="home-showcase">
        <section className="showcase-section">
          <div className="showcase-title-image">
            <img src="/images/text_Nedir.png" alt="İTÜ Yılbaşı Kovanı Nedir?" />
          </div>
          <div className="showcase-content">
          <ReactMarkdown>{showcaseWhat}</ReactMarkdown>
          </div>
        </section>
        <section className="showcase-section">
          <div className="showcase-title-image">
            <img src="/images/text_nasilCalisir.png" alt="Nasıl Çalışır?" />
          </div>
          <div className="showcase-content">
          <ReactMarkdown>{showcaseHow}</ReactMarkdown>
          </div>
        </section>
        <section className="showcase-section">
          <div className="showcase-title-image">
            <img src="/images/text_oneCikan.png" alt="Öne Çıkan Özellikler" />
          </div>
          <div className="showcase-content">
          <ReactMarkdown>{showcaseExtras}</ReactMarkdown>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer id="home-footer">
        <img src="/images/imageItuacm.png" alt="İTÜ ACM" />
        <p>Coded by İTÜ ACM, with <em>la passion</em></p>
      </footer>
    </>
  );
}

export default Home;
