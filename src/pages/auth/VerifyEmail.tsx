import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOneTimeUrlToken } from '../../hooks/useOneTimeUrlToken';
import { verifyEmailWithToken } from '../../api/auth';
import { useAuth } from '../../contexts/useAuth';
import { describeApiError, getEmailTokenProblem, type EmailTokenProblem } from '../../api/errorMessages';
import { FramedButton } from '../../components/ui/FramedButton';
import { markVerificationAttempted } from '../../utils/verificationAttempt';
import './VerifyEmail.css';

type VerifyStatus = 'loading' | 'success' | 'error' | 'no-token';

const VERIFY_TOKEN_MESSAGES: Record<EmailTokenProblem, string> = {
  used: 'Bu doğrulama linki daha önce kullanılmış.',
  expired: 'Doğrulama linki geçersiz veya süresi dolmuş.',
  unauthorized:
    'Bu link e-posta doğrulaması için geçerli değil. Lütfen giriş yapıp yeni bir doğrulama maili isteyin.',
};

const VerifyEmail = () => {
  const [status, setStatus] = useState<VerifyStatus>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const navigate = useNavigate();
  const { user, refreshUser, isAuthenticated } = useAuth();
  // Tokens are single-use: mark the request as started before sending it so
  // StrictMode's double effect run cannot fire a second (failing) request.
  const verificationStarted = useRef(false);

  const token = useOneTimeUrlToken();

  useEffect(() => {
    const verifyEmail = async () => {
      if (!token) {
        setStatus('no-token');
        return;
      }

      if (verificationStarted.current) {
        return;
      }
      verificationStarted.current = true;

      try {
        await verifyEmailWithToken(token);
        setStatus('success');
      } catch (err) {
        setStatus('error');
        const problem = getEmailTokenProblem(err);
        setErrorMessage(problem ? VERIFY_TOKEN_MESSAGES[problem] : describeApiError(err));
      }
    };

    void verifyEmail();
  }, [token]);

  // Refresh the cached user so emailVerified updates, also when auth finishes loading after verification.
  useEffect(() => {
    if (status === 'success' && isAuthenticated) {
      void refreshUser();
    }
  }, [status, isAuthenticated, refreshUser]);

  // A failed link counts as a verification attempt ("doğrulanamadı" from now on).
  const userEmail = user?.email;
  useEffect(() => {
    if (status === 'error') markVerificationAttempted(userEmail);
  }, [status, userEmail]);

  const handleGoHome = () => {
    void navigate(isAuthenticated ? '/home' : '/');
  };

  const handleGoLogin = () => {
    void navigate('/auth/login');
  };

  return (
    <div id="verify-email-container">
      <div className="verify-email-card">
        {status === 'loading' && (
          <>
            <div className="verify-email-icon loading">
              <div className="spinner"></div>
            </div>
            <h1 className="verify-email-title">E-posta Doğrulanıyor</h1>
            <p className="verify-email-message">Lütfen bekleyin...</p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="verify-email-icon success">✓</div>
            <h1 className="verify-email-title">E-posta Doğrulandı!</h1>
            <p className="verify-email-message">
              E-posta adresin başarıyla doğrulandı. Artık tüm özellikleri kullanabilirsin.
            </p>
            <FramedButton onClick={handleGoHome} className="verify-email-btn">
              {isAuthenticated ? 'Ana Sayfaya Git' : 'Giriş Yap'}
            </FramedButton>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="verify-email-icon error">✗</div>
            <h1 className="verify-email-title error">Doğrulama Başarısız</h1>
            <p className="verify-email-message">{errorMessage}</p>
            <div className="verify-email-actions">
              {isAuthenticated ? (
                <FramedButton onClick={handleGoHome} className="verify-email-btn">
                  Ana Sayfaya Git
                </FramedButton>
              ) : (
                <FramedButton onClick={handleGoLogin} className="verify-email-btn">
                  Giriş Yap
                </FramedButton>
              )}
            </div>
          </>
        )}

        {status === 'no-token' && (
          <>
            <div className="verify-email-icon error">?</div>
            <h1 className="verify-email-title error">Geçersiz Link</h1>
            <p className="verify-email-message">
              Doğrulama linki eksik veya geçersiz. Lütfen e-postadaki linki tam olarak kopyaladığınızdan emin
              olun.
            </p>
            <FramedButton onClick={handleGoHome} className="verify-email-btn">
              Ana Sayfaya Git
            </FramedButton>
          </>
        )}
      </div>
    </div>
  );
};

export default VerifyEmail;
