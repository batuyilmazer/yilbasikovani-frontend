import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ApiException } from '../../api/apiFetch';
import { DEPARTMENT_LABELS, type Department } from '../../api/types';

const DEPARTMENTS = Object.entries(DEPARTMENT_LABELS) as [Department, string][];

const Register = () => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [department, setDepartment] = useState<Department | ''>('');
  const [matchSignature, setMatchSignature] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const validateEmail = (email: string): boolean => {
    return email.endsWith('@itu.edu.tr');
  };

  const validatePassword = (password: string): boolean => {
    return password.length >= 8;
  };

  const validateMatchSignature = (signature: string): boolean => {
    return signature.length === 20;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validate first name
    if (firstName.trim().length < 2) {
      setError('İsim en az 2 karakter olmalıdır.');
      return;
    }

    // Validate last name
    if (lastName.trim().length < 2) {
      setError('Soyisim en az 2 karakter olmalıdır.');
      return;
    }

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

    // Validate department
    if (!department) {
      setError('Lütfen bölümünüzü seçin.');
      return;
    }

    // Validate matchSignature (exactly 20 characters)
    if (!validateMatchSignature(matchSignature)) {
      setError('Eşleşme imzası tam olarak 20 karakter olmalıdır.');
      return;
    }

    setIsSubmitting(true);

    try {
      await register({
        email,
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        department,
        matchSignature,
      });
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiException) {
        // Handle specific error codes
        if (err.code === 'EMAIL_IN_USE') {
          setError('Bu e-posta adresi zaten kullanılıyor.');
        } else if (err.code === 'VALIDATION_ERROR' && err.details) {
          const messages = err.details.map((d) => d.message).join(' ');
          setError(messages);
        } else if (err.code === 'FORBIDDEN') {
          setError('Kayıtlar şu anda kapalı.');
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
    <div>
      <h2>Hesap Oluştur</h2>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="firstName">İsmin</label>
          <input
            type="text"
            id="firstName"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="İsminizi girin"
            required
            minLength={2}
            disabled={isSubmitting}
          />
        </div>
        <div>
          <label htmlFor="lastName">Soyismin</label>
          <input
            type="text"
            id="lastName"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Soyisminizi girin"
            required
            minLength={2}
            disabled={isSubmitting}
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
            disabled={isSubmitting}
          />
        </div>
        <div>
          <label htmlFor="department">Bölümün</label>
          <select
            id="department"
            value={department}
            onChange={(e) => setDepartment(e.target.value as Department)}
            required
            disabled={isSubmitting}
          >
            <option value="">Bölüm seçin...</option>
            {DEPARTMENTS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="matchSignature">Eşleşme İmzası</label>
          <input
            type="text"
            id="matchSignature"
            value={matchSignature}
            onChange={(e) => setMatchSignature(e.target.value.slice(0, 20))}
            placeholder="Tam 20 karakter girin"
            required
            minLength={20}
            maxLength={20}
            disabled={isSubmitting}
          />
          <small style={{ display: 'block', marginTop: '4px', color: '#666' }}>
            {matchSignature.length}/20 karakter
          </small>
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
            disabled={isSubmitting}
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
            disabled={isSubmitting}
          />
        </div>
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Kayıt yapılıyor...' : 'Hesap Oluştur'}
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
