import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOneTimeUrlToken } from '../../hooks/useOneTimeUrlToken';
import { resetPasswordWithToken } from '../../api/auth';
import { describeApiError, getEmailTokenProblem, type EmailTokenProblem } from '../../api/errorMessages';
import { FramedInput } from '../../components/ui/FramedInput';
import { FramedButton } from '../../components/ui/FramedButton';
import './ResetPassword.css';

type ResetPasswordStatus = 'form' | 'loading' | 'success' | 'error' | 'no-token';

const RESET_TOKEN_MESSAGES: Record<EmailTokenProblem, string> = {
  used: 'Bu şifre sıfırlama linki daha önce kullanılmış. Lütfen yeni bir link talep edin.',
  expired: 'Şifre sıfırlama linki geçersiz veya süresi dolmuş. Lütfen yeni bir link talep edin.',
  unauthorized:
    'Bu link şifre sıfırlama için geçerli değil. Lütfen e-postadaki linki kullanın ya da yeni bir link talep edin.',
};

const ResetPassword = () => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<ResetPasswordStatus>('form');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navigate = useNavigate();
  const token = useOneTimeUrlToken();

  // Check token on mount
  useEffect(() => {
    if (!token) {
      setStatus('no-token');
    }
  }, [token]);

  const validatePassword = (password: string): boolean => {
    return password.length >= 8;
  };

  const validatePasswordsMatch = (password: string, confirm: string): boolean => {
    return password === confirm;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validate password
    if (!validatePassword(newPassword)) {
      setError('Şifre en az 8 karakter olmalıdır.');
      return;
    }

    // Validate passwords match
    if (!validatePasswordsMatch(newPassword, confirmPassword)) {
      setError('Şifreler eşleşmiyor. Lütfen tekrar kontrol edin.');
      return;
    }

    if (!token) {
      setError('Geçersiz token. Lütfen e-postadaki linki tekrar kullanın.');
      setStatus('no-token');
      return;
    }

    setIsSubmitting(true);
    setStatus('loading');

    try {
      await resetPasswordWithToken(token, newPassword);
      setStatus('success');
      // Redirect to login after 3 seconds
      setTimeout(() => {
        void navigate('/auth/login', { replace: true });
      }, 3000);
    } catch (err) {
      setStatus('error');
      const problem = getEmailTokenProblem(err);
      setError(
        problem
          ? RESET_TOKEN_MESSAGES[problem]
          : describeApiError(err, { VALIDATION_ERROR: 'Şifren en az 8 karakter olmalı.' })
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoLogin = () => {
    void navigate('/auth/login', { replace: true });
  };

  const handleGoForgotPassword = () => {
    void navigate('/auth/forgot-password', { replace: true });
  };

  if (!token) {
    return (
      <div id="reset-password-container">
        <div className="reset-password-card">
          <div className="reset-password-icon error">?</div>
          <h1 className="reset-password-title error">Geçersiz Link</h1>
          <p className="reset-password-message">
            Şifre sıfırlama linki eksik veya geçersiz. Lütfen e-postadaki linki tam olarak kopyaladığınızdan
            emin olun.
          </p>
          <div className="reset-password-actions">
            <FramedButton onClick={handleGoForgotPassword} className="reset-password-btn">
              Yeni Link Talep Et
            </FramedButton>
            <FramedButton onClick={handleGoLogin} className="reset-password-btn">
              Giriş Sayfasına Dön
            </FramedButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="reset-password-container">
      <div className="reset-password-card">
        {status === 'form' && (
          <>
            <img
              id="reset-password-title"
              src="/images/text_yeniSifreBelirle.webp"
              width={1440}
              height={791}
              decoding="async"
              alt="Yeni Şifre Belirle"
            />
            <p className="reset-password-description">
              Yeni şifreni belirle. Şifren en az 8 karakter olmalıdır.
            </p>
            {error && <p className="reset-password-error">{error}</p>}
            <form id="reset-password-form" onSubmit={handleSubmit}>
              <div className="reset-password-field">
                <label htmlFor="newPassword">Yeni Şifren</label>
                <FramedInput
                  type="password"
                  id="newPassword"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="En az 8 karakter"
                  required
                  minLength={8}
                  disabled={isSubmitting}
                  // Single-purpose page: the user came here to fill this one field.
                  // eslint-disable-next-line jsx-a11y/no-autofocus
                  autoFocus
                />
              </div>
              <div className="reset-password-field">
                <label htmlFor="confirmPassword">Şifreni Tekrar Gir</label>
                <FramedInput
                  type="password"
                  id="confirmPassword"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Şifreni tekrar gir"
                  required
                  minLength={8}
                  disabled={isSubmitting}
                />
              </div>
              <FramedButton type="submit" disabled={isSubmitting} id="reset-password-submit-btn">
                {isSubmitting ? 'Şifre Sıfırlanıyor...' : 'Şifremi Sıfırla'}
              </FramedButton>
            </form>
          </>
        )}

        {status === 'loading' && (
          <>
            <div className="reset-password-icon loading">
              <div className="spinner"></div>
            </div>
            <h1 className="reset-password-title">Şifre Sıfırlanıyor</h1>
            <p className="reset-password-message">Lütfen bekleyin...</p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="reset-password-icon success">✓</div>
            <h1 className="reset-password-title">Şifre Başarıyla Sıfırlandı!</h1>
            <p className="reset-password-message">
              Şifren başarıyla güncellendi. Yeni şifrenle giriş yapabilirsin.
            </p>
            <p className="reset-password-note">Giriş sayfasına yönlendiriliyorsun...</p>
            <FramedButton onClick={handleGoLogin} className="reset-password-btn">
              Giriş Sayfasına Git
            </FramedButton>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="reset-password-icon error">✗</div>
            <h1 className="reset-password-title error">Şifre Sıfırlama Başarısız</h1>
            <p className="reset-password-message">{error}</p>
            <div className="reset-password-actions">
              <FramedButton onClick={() => setStatus('form')} className="reset-password-btn">
                Tekrar Dene
              </FramedButton>
              <FramedButton onClick={handleGoForgotPassword} className="reset-password-btn">
                Yeni Link Talep Et
              </FramedButton>
              <FramedButton onClick={handleGoLogin} className="reset-password-btn">
                Giriş Sayfasına Dön
              </FramedButton>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ResetPassword;
