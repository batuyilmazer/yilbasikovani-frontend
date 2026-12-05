import { useId, useState } from 'react';
import { adminLogin } from './adminApi';
import { describeAdminError } from './errors';

/** Admin sign-in (`POST /admin/login`): the organizers' shared admin account, not the user's own. */
export function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const emailId = useId();
  const passwordId = useId();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await adminLogin(email.trim(), password);
    } catch (err) {
      setError(describeAdminError(err));
      setBusy(false);
    }
  };

  return (
    <form className="admin-login" onSubmit={(event) => void submit(event)}>
      <h1>Admin girişi</h1>
      <p className="admin-muted">
        Admin API kendi hesabıyla açılır (sunucudaki admin e-postası ve şifresi). Oturum bu sekme kapanınca
        biter.
      </p>
      <label className="admin-field" htmlFor={emailId}>
        <span>Admin e-postası</span>
        <input
          id={emailId}
          type="email"
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label className="admin-field" htmlFor={passwordId}>
        <span>Şifre</span>
        <input
          id={passwordId}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        className="admin-button admin-button--primary"
        disabled={busy || !email.trim() || !password}
      >
        {busy ? 'Giriş yapılıyor...' : 'Giriş yap'}
      </button>
    </form>
  );
}
