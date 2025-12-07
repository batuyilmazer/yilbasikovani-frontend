import { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { verifyEmailWithToken } from '../../api/auth';
import { useAuth } from '../../contexts/AuthContext';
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
  const hasVerified = useRef(false); // React Strict Mode için: doğrulamanın sadece bir kez yapılmasını sağlar

  const token = searchParams.get('token');

  useEffect(() => {
    const verifyEmail = async () => {
      if (!token) {
        setStatus('no-token');
        return;
      }

      // Eğer zaten doğrulama yapıldıysa tekrar yapma (React Strict Mode için)
      if (hasVerified.current) {
        return;
      }

      try {
        await verifyEmailWithToken(token);
        hasVerified.current = true; // Başarılı olduğunda işaretle
        setStatus('success');
        // Refresh user data to update emailVerified status
        if (isAuthenticated) {
          await refreshUser();
        }
      } catch (err) {
        // Eğer zaten başarılı doğrulama yapıldıysa, hata gösterme (React Strict Mode için)
        if (hasVerified.current) {
          return;
        }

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

    verifyEmail();
  }, [token]); // isAuthenticated ve refreshUser'ı dependency'den çıkardık

  const handleGoHome = () => {
    navigate(isAuthenticated ? '/home' : '/');
  };

  const handleGoLogin = () => {
    navigate('/auth/login');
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

