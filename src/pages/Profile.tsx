import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { DEPARTMENT_LABELS } from '../api/types';
import { VERIFY_MAIL_ERRORS, describeApiError, hasErrorCode } from '../api/errorMessages';
import { requestVerificationEmail } from '../api/auth';
import { SolidButton } from '../components/ui/SolidButton';
import { useCanWrite } from '../hooks/useCanWrite';
import { NotificationSettings } from '../pwa/NotificationSettings';
import verifiedCheck from '../assets/verifiedCheck.svg';
import {
  hasAttemptedVerification,
  markVerificationAttempted,
  unverifiedLabel,
} from '../utils/verificationAttempt';
import './Profile.css';

type SendState = 'idle' | 'sending' | 'sent' | 'error';

function Profile() {
  const { user, isLoading, refreshUser } = useAuth();
  const canWrite = useCanWrite();
  const [sendState, setSendState] = useState<SendState>('idle');
  const [sendError, setSendError] = useState('');
  const [attempted, setAttempted] = useState(() => hasAttemptedVerification(user?.email));

  const sendVerification = async () => {
    setSendState('sending');
    try {
      await requestVerificationEmail();
      markVerificationAttempted(user?.email);
      setAttempted(true);
      setSendState('sent');
    } catch (err) {
      // Verified in the meantime (e.g. on another device): reload to show it.
      if (hasErrorCode(err, 'EMAIL_ALREADY_VERIFIED')) {
        void refreshUser();
        setSendState('idle');
        return;
      }
      setSendError(describeApiError(err, VERIFY_MAIL_ERRORS));
      setSendState('error');
    }
  };

  if (isLoading) {
    return <div style={{ textAlign: 'center', padding: '2rem' }}>Yükleniyor...</div>;
  }

  return (
    <div className="profile-container">
      <Link to="/home" className="profile-back-link">
        &lt; Geri
      </Link>

      {user && (
        <div className="profile-body">
          <img
            className="profile-title"
            src="/images/text_Profil.webp"
            width={820}
            height={376}
            decoding="async"
            alt="Profil Bilgilerin"
          />
          <div className="profile-card">
            {user.participant && (
              <>
                <p className="profile-name">
                  {user.participant.firstName} {user.participant.lastName}
                </p>
                <p className="profile-secondary">
                  {DEPARTMENT_LABELS[user.participant.department] || user.participant.department}
                </p>
              </>
            )}
            <div className="profile-email-info">
              <span className="profile-email-label">E-posta:</span>
              <span className="profile-email-value">{user.email}</span>
              {user.emailVerified ? (
                <span className="profile-email-status">
                  E-posta doğrulandı
                  <img src={verifiedCheck} width={21} height={21} alt="" />
                </span>
              ) : (
                <span className="profile-email-status profile-email-status--pending">
                  E-posta {unverifiedLabel(attempted)}
                </span>
              )}
            </div>
          </div>

          {!user.emailVerified && (
            <div className="profile-verify">
              {sendState === 'sent' ? (
                <p className="profile-verify-note" role="status">
                  Doğrulama e-postası gönderildi. Gelen kutunu kontrol et.
                </p>
              ) : (
                <SolidButton
                  variant="primary"
                  block
                  onClick={sendVerification}
                  disabled={sendState === 'sending' || !canWrite}
                >
                  {sendState === 'sending' ? 'Gönderiliyor…' : 'E-postanı Doğrula'}
                </SolidButton>
              )}
              {sendState === 'error' && (
                <p className="profile-verify-note profile-verify-note--error" role="alert">
                  {sendError}
                </p>
              )}
            </div>
          )}

          <NotificationSettings />

          <SolidButton to="/profile/settings" className="profile-settings-link">
            Profil Ayarları&nbsp;&nbsp;›
          </SolidButton>
        </div>
      )}
    </div>
  );
}

export default Profile;
