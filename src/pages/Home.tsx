import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { DEPARTMENT_LABELS } from '../api/types';
import { requestVerificationEmail } from '../api/auth';
import './Home.css';

function Home() {
  const { user, logout, isLoading } = useAuth();
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [emailError, setEmailError] = useState('');

  const handleLogout = async () => {
    await logout();
  };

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
      <h1>🎄 ITU Tree</h1>
      <p>Hoş geldin!</p>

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

      {user && (
        <div style={{ marginTop: '1.5rem' }}>
          <h2>Profil Bilgilerin</h2>
          <div style={{ 
            background: '#f5f5f5', 
            padding: '1rem', 
            borderRadius: '8px',
            marginTop: '1rem'
          }}>
            <p><strong>E-posta:</strong> {user.email}</p>
            <p>
              <strong>E-posta Doğrulandı:</strong>{' '}
              {user.emailVerified ? '✅ Evet' : '❌ Hayır'}
            </p>
            {user.participant && (
              <>
                <p>
                  <strong>İsim:</strong> {user.participant.firstName} {user.participant.lastName}
                </p>
                <p>
                  <strong>Bölüm:</strong>{' '}
                  {DEPARTMENT_LABELS[user.participant.department] || user.participant.department}
                </p>
              </>
            )}
          </div>
        </div>
      )}

      <div style={{ marginTop: '2rem' }}>
        <button
          onClick={handleLogout}
          style={{
            padding: '0.75rem 1.5rem',
            fontSize: '1rem',
            cursor: 'pointer',
            backgroundColor: '#dc3545',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
          }}
        >
          Çıkış Yap
        </button>
      </div>
    </div>
  );
}

export default Home;
