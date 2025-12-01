import { useState } from 'react';
import { Link } from 'react-router-dom';

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const validateEmail = (email: string): boolean => {
    return email.endsWith('@itu.edu.tr');
  };

  const validatePassword = (password: string): boolean => {
    return password.length >= 8;
  };

  const handleSubmit = (e: React.FormEvent) => {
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

    // Validate password confirmation
    if (password !== confirmPassword) {
      setError('Şifreler eşleşmiyor!');
      return;
    }

    // TODO: Implement registration logic
    console.log('Register:', { name, email, password });
  };

  return (
    <div>
      <h2>Hesap Oluştur</h2>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="name">İsmin ve Soyismin</label>
          <input
            type="text"
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter your full name"
            required
          />
        </div>
        <div>
          <label htmlFor="email">İTÜ Mail'in</label>
          <input
            type="email"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ornek@itu.edu.tr"
            required
          />
        </div>
        <div>
          <label htmlFor="password">Şifren</label>
          <input
            type="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="En az 8 karakter"
            required
            minLength={8}
          />
        </div>
        <div>
          <label htmlFor="confirmPassword">Şifreni Onayla</label>
          <input
            type="password"
            id="confirmPassword"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Şifreni tekrar gir"
            required
            minLength={8}
          />
        </div>
        <button type="submit">
          Hesap Oluştur
        </button>
      </form>
      <div>
        <p>
          Zaten hesabın var mı? <Link to="/auth/login">Giriş Yap</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
