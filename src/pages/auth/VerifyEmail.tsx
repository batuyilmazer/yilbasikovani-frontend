import { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { verifyEmailWithToken } from '../../api/auth';
import { useAuth } from '../../contexts/useAuth';
import { ApiException } from '../../api/apiFetch';
import { FramedButton } from '../../components/ui/FramedButton';
import './VerifyEmail.css';

type VerifyStatus = 'loading' | 'success' | 'error' | 'no-token';

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<VerifyStatus>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const navigate = useNavigate();
  const { refreshUser, isAuthenticated } = useAuth();
  // Tokens are single-use: mark the request as started before sending it so
  // StrictMode's double effect run cannot fire a second (failing) request.
  const verificationStarted = useRef(false);

  const token = searchParams.get('token');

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
        if (err instanceof ApiException) {
          if (err.message.includes('Token used')) {
            setErrorMessage('Bu doğrulama linki daha önce kullanılmış.');
          } else if (err.message.includes('expired') || err.message.includes('invalid')) {
            setErrorMessage('Doğrulama linki geçersiz veya süresi dolmuş.');
          } else if (err.code === 'UNAUTHORIZED') {
            setErrorMessage('Doğrulama başarısız. Lütfen giriş yapın ve tekrar deneyin.');
          } else {
            setErrorMessage(err.message);
          }
        } else {
          setErrorMessage('Bir hata oluştu. Lütfen tekrar deneyin.');
        }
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
              Doğrulama linki eksik veya geçersiz. Lütfen e-postadaki linki tam olarak
              kopyaladığınızdan emin olun.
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

