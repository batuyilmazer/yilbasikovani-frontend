import { useState } from 'react';
import FramedInput from '../../../components/ui/FramedInput/FramedInput';
import FramedButton from '../../../components/ui/FramedButton/FramedButton';
import FramedCheckbox from '../../../components/ui/FramedCheckbox/FramedCheckbox';
import Modal from '../../../components/ui/Modal/Modal';
import kvkkHtml from '../../../contents/kvkk.md';

interface CredentialsStepProps {
  email: string;
  setEmail: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  kvkkAccepted: boolean;
  setKvkkAccepted: (value: boolean) => void;
  error: string;
  isSubmitting: boolean;
  onNext: () => void;
}

const CredentialsStep = ({
  email,
  setEmail,
  password,
  setPassword,
  kvkkAccepted,
  setKvkkAccepted,
  error,
  isSubmitting,
  onNext,
}: CredentialsStepProps) => {
  const [isKvkkModalOpen, setIsKvkkModalOpen] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNext();
  };

  const handleKvkkLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setIsKvkkModalOpen(true);
  };

  return (
    <>
      <img
        src="/images/text_hesapolustur.webp" width={1373} height={972} decoding="async"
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
            autoComplete="email"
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
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="En az 8 karakter"
            required
            minLength={8}
            disabled={isSubmitting}
          />
        </div>
        <div className="register-kvkk-checkbox">
          <FramedCheckbox
            checked={kvkkAccepted}
            onChange={setKvkkAccepted}
            disabled={isSubmitting}
          />
          <span className="register-kvkk-text">
            <a href="/kvkk" onClick={handleKvkkLinkClick} className="register-kvkk-link">
              KVKK Aydınlatma Metni
            </a>
            'ni okudum ve kabul ediyorum.
          </span>
        </div>
        <FramedButton type="submit" disabled={isSubmitting} className="register-submit-btn">
          İlerle
        </FramedButton>
      </form>
      <Modal isOpen={isKvkkModalOpen} onClose={() => setIsKvkkModalOpen(false)} title="KVKK Aydınlatma Metni">
        {/* Build-time HTML from repo markdown (trusted content) */}
        <div dangerouslySetInnerHTML={{ __html: kvkkHtml }} />
      </Modal>
    </>
  );
};

export default CredentialsStep;

