import { useId } from 'react';
import FramedButton from '../../../components/ui/FramedButton/FramedButton';
import { GIFT_AVOIDANCE_QUESTION } from '../registrationQuestions';

interface GiftAvoidanceStepProps {
  value: string;
  onChange: (value: string) => void;
  questionIndex: number;
  totalQuestions: number;
  onSubmit: () => void;
  onBack: () => void;
  isSubmitting: boolean;
  error: string;
  errorSubMessage?: string;
}

/** Question 12 (optional free text): what the gift should avoid. Last step before the account is created. */
const GiftAvoidanceStep = ({
  value,
  onChange,
  questionIndex,
  totalQuestions,
  onSubmit,
  onBack,
  isSubmitting,
  error,
  errorSubMessage,
}: GiftAvoidanceStepProps) => {
  const fieldId = useId();
  const hintId = useId();
  const { text, hint, maxLength } = GIFT_AVOIDANCE_QUESTION;

  return (
    <div className="question-step">
      <div className="question-progress">
        <span>
          Soru {questionIndex + 1} / {totalQuestions} · İsteğe bağlı
        </span>
      </div>

      {error && (
        <div>
          <p className="register-error register-error-large">{error}</p>
          {errorSubMessage && <p className="register-error-sub">{errorSubMessage}</p>}
        </div>
      )}

      <div className="question-card">
        <label htmlFor={fieldId} className="question-text">
          {text}
        </label>
        <p id={hintId} className="gift-avoidance-hint">
          {hint}
        </p>
        <textarea
          id={fieldId}
          className="gift-avoidance-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={maxLength}
          rows={4}
          placeholder="Boş bırakabilirsin"
          aria-describedby={hintId}
          disabled={isSubmitting}
        />
        <p className="gift-avoidance-counter" aria-hidden="true">
          {value.length} / {maxLength}
        </p>
      </div>

      <div className="register-navigation">
        <button type="button" className="register-back-btn" onClick={onBack} disabled={isSubmitting}>
          &lt; Geri
        </button>
        <FramedButton onClick={onSubmit} disabled={isSubmitting} className="register-submit-btn">
          {isSubmitting ? 'Kayıt yapılıyor...' : 'Hesap Oluştur'}
        </FramedButton>
      </div>
    </div>
  );
};

export default GiftAvoidanceStep;
