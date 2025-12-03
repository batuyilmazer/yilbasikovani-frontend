import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { requestVerificationEmail } from '../api/auth';
import { FramedButton } from '../components/ui/FramedButton';
import './Home.css';

function Home() {
  const { user, isLoading } = useAuth();
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [emailError, setEmailError] = useState('');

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
              {sendingEmail ? 'Gönderiliyor...' : 'Doğrulama E-postası Gönder'}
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
  );
}

export default Home;
