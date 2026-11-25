import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/useAuth';
import { ApiException } from '../../api/apiFetch';
import { FramedInput } from '../../components/ui/FramedInput';
import { FramedButton } from '../../components/ui/FramedButton';
import './Login.css';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Get the intended destination or default to home
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/';

  const validateEmail = (email: string): boolean => {
    return email.endsWith('@itu.edu.tr');
  };

  const validatePassword = (password: string): boolean => {
    return password.length >= 8;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validate email
    if (!validateEmail(email)) {
      setError('E-posta adresi @itu.edu.tr ile bitmelidir.');
      return;
    }

    // Validate password
    if (!validatePassword(password)) {
      setError('Şifre en az 8 karakter olmalıdır.');
      return;
    }

    setIsSubmitting(true);

    try {
      await login({ email, password });
      void navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiException) {
        // Handle specific error codes
        if (err.code === 'INVALID_CREDENTIALS') {
          setError('E-posta veya şifre hatalı.');
        } else if (err.code === 'VALIDATION_ERROR' && err.details) {
          const messages = err.details.map((d) => d.message).join(' ');
          setError(messages);
        } else {
          setError(err.message);
        }
      } else {
        setError('Bir hata oluştu. Lütfen tekrar deneyin.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="login-container">
      {/* Top-left back button */}
      <button
        type="button"
        className="login-top-back-btn"
        onClick={() => navigate('/')}
      >
        &lt; Geri
      </button>

      <img id="login-title" src="/images/text_girisyap.webp" width={912} height={944} decoding="async" alt="Giriş Yap" />
      {error && <p id="login-error">{error}</p>}
      <form id="login-form" onSubmit={handleSubmit}>
        <div className="login-field">
          <label htmlFor="email">İTÜ Mail'in</label>
          <FramedInput
            type="email"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ornek@itu.edu.tr"
            required
            disabled={isSubmitting}
          />
        </div>
        <div className="login-field">
          <label htmlFor="password">Şifren</label>
          <FramedInput
            type="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="En az 8 karakter"
            required
            minLength={8}
            disabled={isSubmitting}
          />
        </div>
        <FramedButton type="submit" disabled={isSubmitting} id="login-submit-btn">
          {isSubmitting ? 'Giriş yapılıyor...' : 'Giriş Yap'}
        </FramedButton>
        <div className="login-forgot-password">
          <button
            type="button"
            className="login-forgot-password-link"
            onClick={() => navigate('/auth/forgot-password')}
            disabled={isSubmitting}
          >
            Şifremi Unuttum
          </button>
        </div>
      </form>
    </div>
  );
};

export default Login;
