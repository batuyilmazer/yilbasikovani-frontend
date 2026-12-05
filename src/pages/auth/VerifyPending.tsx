import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/useAuth';
import { EmailVerifyCard } from '../../components/EmailVerifyCard';
import { NotificationSettings } from '../../pwa/NotificationSettings';
import './VerifyPending.css';

const POLL_MS = 10_000;

/**
 * Last step of registration: the account exists but stays out of the draw until the
 * address is verified. Re-checks the user so the page moves on once the link is opened
 * (also when it is opened on another device).
 */
function VerifyPending() {
  const { user, refreshUser } = useAuth();
  const verified = !!user?.emailVerified;

  useEffect(() => {
    if (verified) return;
    const check = () => {
      if (document.visibilityState === 'visible') void refreshUser();
    };
    const timer = window.setInterval(check, POLL_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [verified, refreshUser]);

  if (verified) {
    return <Navigate to="/home" replace />;
  }

  return (
    <div className="verify-pending-container">
      <p className="verify-pending-step">Kayıt · Son Adım</p>
      <h1 className="verify-pending-title">E-postanı Doğrula</h1>
      <EmailVerifyCard context="register" />
      {/* The backend reminds unverified accounts by push before it deletes them (30 min). */}
      <div className="verify-pending-notifications">
        <NotificationSettings offText="Doğrulamayı unutursan hatırlatalım mı? Eşleşmen açıklandığında ve yeni mesaj geldiğinde de haber veririz." />
      </div>
    </div>
  );
}

export default VerifyPending;
