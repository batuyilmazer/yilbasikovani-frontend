import { Link } from 'react-router-dom';
import { DEPARTMENT_LABELS, type Department } from '../../../api/types';

const DEPARTMENTS = Object.entries(DEPARTMENT_LABELS) as [Department, string][];

interface PersonalInfoStepProps {
  firstName: string;
  setFirstName: (value: string) => void;
  lastName: string;
  setLastName: (value: string) => void;
  email: string;
  setEmail: (value: string) => void;
  department: Department | '';
  setDepartment: (value: Department | '') => void;
  password: string;
  setPassword: (value: string) => void;
  confirmPassword: string;
  setConfirmPassword: (value: string) => void;
  error: string;
  isSubmitting: boolean;
  onNext: () => void;
}

const PersonalInfoStep = ({
  firstName,
  setFirstName,
  lastName,
  setLastName,
  email,
  setEmail,
  department,
  setDepartment,
  password,
  setPassword,
  confirmPassword,
  setConfirmPassword,
  error,
  isSubmitting,
  onNext,
}: PersonalInfoStepProps) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNext();
  };

  return (
    <>
      <img
        src="/images/text_hesapolustur.png"
        alt="Hesap Oluştur"
        className="register-title-image"
      />
      {error && <p className="register-error">{error}</p>}
      <form onSubmit={handleSubmit} className="register-form">
        <div className="register-field">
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
        <div className="register-field">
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
        <div className="register-field">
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
        <div className="register-field">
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
        <div className="register-field">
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
        <div className="register-field">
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
        <button type="submit" className="register-next-btn" disabled={isSubmitting}>
          İlerle
        </button>
      </form>
      <div className="register-footer">
        <p>
          Zaten hesabın var mı? <Link to="/auth/login">Giriş Yap</Link>
        </p>
      </div>
    </>
  );
};

export default PersonalInfoStep;

