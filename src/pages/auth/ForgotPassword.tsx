import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { requestPasswordReset } from '../../api/auth';
import { ApiException } from '../../api/apiFetch';
import { FramedInput } from '../../components/ui/FramedInput';
import { FramedButton } from '../../components/ui/FramedButton';
import './ForgotPassword.css';

type ForgotPasswordStatus = 'form' | 'success' | 'error';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<ForgotPasswordStatus>('form');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navigate = useNavigate();

  const validateEmail = (email: string): boolean => {
    return email.endsWith('@itu.edu.tr');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validate email
    if (!validateEmail(email)) {
      setError('E-posta adresi @itu.edu.tr ile bitmelidir.');
      return;
    }

    setIsSubmitting(true);

    try {
      await requestPasswordReset(email);
      setStatus('success');
    } catch (err) {
      setStatus('error');
      if (err instanceof ApiException) {
        if (err.code === 'NOT_FOUND') {
          setError('Bu e-posta adresi ile kayıtlı bir kullanıcı bulunamadı.');
        } else if (err.code === 'VALIDATION_ERROR' && err.details) {
          const messages = err.details.map((d) => d.message).join(' ');
          setError(messages);
        } else {
          setError(err.message || 'Bir hata oluştu. Lütfen tekrar deneyin.');
        }
      } else {
        setError('Bir hata oluştu. Lütfen tekrar deneyin.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoLogin = () => {
    void navigate('/auth/login');
  };

  const handleGoBack = () => {
    void navigate('/auth/login');
  };

  return (
    <div id="forgot-password-container">
      {/* Top-left back button */}
      <button
        type="button"
        className="forgot-password-top-back-btn"
        onClick={handleGoBack}
      >
        &lt; Geri
      </button>

      {status === 'form' && (
        <>
          <img id="forgot-password-title" src="/images/text_sifremiUnuttum.webp" width={1209} height={779} decoding="async" alt="Şifremi Unuttum" />
          <p className="forgot-password-description">
            Şifreni sıfırlamak için İTÜ e-posta adresini gir. Sana şifre sıfırlama
            bağlantısı göndereceğiz.
          </p>
          {error && <p className="forgot-password-error">{error}</p>}
          <form id="forgot-password-form" onSubmit={handleSubmit}>
            <div className="forgot-password-field">
              <label htmlFor="email">İTÜ Mail'in</label>
              <FramedInput
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@itu.edu.tr"
                required
                disabled={isSubmitting}
                autoFocus
              />
            </div>
            <FramedButton type="submit" disabled={isSubmitting} id="forgot-password-submit-btn">
              {isSubmitting ? 'Gönderiliyor...' : 'Gönder'}
            </FramedButton>
          </form>
        </>
      )}

      {status === 'success' && (
        <div className="forgot-password-success-card">
          <div className="forgot-password-icon success">✓</div>
          <h1 className="forgot-password-title">E-posta Gönderildi!</h1>
          <p className="forgot-password-message">
            <strong>{email}</strong> adresine şifre sıfırlama bağlantısı gönderdik.
            Lütfen e-posta kutunuzu kontrol edin ve bağlantıya tıklayın.
          </p>
          <p className="forgot-password-note">
            E-postayı görmüyorsanız spam klasörünü kontrol etmeyi unutmayın.
          </p>
          <FramedButton onClick={handleGoLogin} className="forgot-password-btn">
            Giriş Sayfasına Dön
          </FramedButton>
        </div>
      )}

      {status === 'error' && (
        <div className="forgot-password-error-card">
          <div className="forgot-password-icon error">✗</div>
          <h1 className="forgot-password-title error">Hata Oluştu</h1>
          <p className="forgot-password-message">{error}</p>
          <div className="forgot-password-actions">
            <FramedButton onClick={() => setStatus('form')} className="forgot-password-btn">
              Tekrar Dene
            </FramedButton>
            <FramedButton onClick={handleGoLogin} className="forgot-password-btn">
              Giriş Sayfasına Dön
            </FramedButton>
          </div>
        </div>
      )}
    </div>
  );
};

export default ForgotPassword;

