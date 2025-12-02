import FramedInput from '../../../components/ui/FramedInput/FramedInput';
import FramedButton from '../../../components/ui/FramedButton/FramedButton';

interface CredentialsStepProps {
  email: string;
  setEmail: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  error: string;
  isSubmitting: boolean;
  onNext: () => void;
  onBack: () => void;
}

const CredentialsStep = ({
  email,
  setEmail,
  password,
  setPassword,
  error,
  isSubmitting,
  onNext,
  onBack,
}: CredentialsStepProps) => {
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
        <div className="register-field">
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
        <div className="register-navigation">
          <button
            type="button"
            className="register-back-btn"
            onClick={onBack}
            disabled={isSubmitting}
          >
            &lt; Geri
          </button>
          <FramedButton type="submit" disabled={isSubmitting} className="register-submit-btn">
            İlerle
          </FramedButton>
        </div>
      </form>
    </>
  );
};

export default CredentialsStep;

