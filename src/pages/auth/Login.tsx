import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/useAuth';
import { describeApiError } from '../../api/errorMessages';
import { FramedInput } from '../../components/ui/FramedInput';
import { FramedButton } from '../../components/ui/FramedButton';
import './Login.css';
import { isItuEmail } from '../../utils/ituEmail';

/** The in-app page ProtectedRoute was sent away from (path and query), or home. */
function returnPath(state: unknown): string {
  const from = (state as { from?: { pathname?: unknown; search?: unknown } } | null)?.from;
  const pathname = typeof from?.pathname === 'string' ? from.pathname : '';
  if (!pathname.startsWith('/') || pathname.startsWith('//')) return '/home';
  return pathname + (typeof from?.search === 'string' ? from.search : '');
}

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Get the intended destination or default to home
  const from = returnPath(location.state);

  const validatePassword = (password: string): boolean => {
    return password.length >= 8;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validate email
    if (!isItuEmail(email)) {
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
      setError(describeApiError(err, { VALIDATION_ERROR: 'Geçerli bir İTÜ e-posta adresi ve şifre gir.' }));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="login-container">
      {/* Top-left back button */}
      <button type="button" className="login-top-back-btn" onClick={() => navigate('/')}>
        &lt; Geri
      </button>

      <img
        id="login-title"
        src="/images/text_girisyap.webp"
        width={912}
        height={944}
        decoding="async"
        alt="Giriş Yap"
      />
      {error && <p id="login-error">{error}</p>}
      <form id="login-form" onSubmit={handleSubmit}>
        <div className="login-field">
          <label htmlFor="email">İTÜ Mail'in</label>
          <FramedInput
            type="email"
            id="email"
            autoComplete="email"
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
            autoComplete="current-password"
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
