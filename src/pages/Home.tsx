import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { requestVerificationEmail } from '../api/auth';
import { getStatus, getNextPhaseInfo } from '../api/status';
import { type AppStatus, type AppState, APP_STATE_LABELS } from '../api/types';
import { FramedButton } from '../components/ui/FramedButton';
import './Home.css';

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

  if (isLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '2rem' }}>
        Yükleniyor...
      </div>
    );
  }

  return (
    <div className="home-container">
      {/* Logo */}
      <div className="home-logo">
        <img src="/images/Logo.png" alt="ITU Tree Logo" />
      </div>

      <div className="home-body">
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
                <p>Tüm özellikleri kullanabilmek için e-posta adresini doğrula.</p>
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
                {sendingEmail ? 'Gönderiliyor...' : 'Gönderme e-postası Gönder'}
              </button>
            )}
            {emailError && <span className="email-verify-error">{emailError}</span>}
          </div>
        )}

        <div className="home-nav-buttons">
          <FramedButton to="/profile">
            Profilin
          </FramedButton>
        </div>
      </div>
    </div>
  );
}

export default Home;
