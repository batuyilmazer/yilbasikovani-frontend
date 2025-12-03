import FramedButton from '../../../components/ui/FramedButton/FramedButton';
import './MultiSelectStep.css';

// 50 options: A-Z (26) + a-x (24)
const MULTI_SELECT_OPTIONS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
  'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x',
];

interface MultiSelectStepProps {
  selectedOptions: string[];
  onToggle: (option: string) => void;
  onNext: () => void;
  onBack: () => void;
  isSubmitting: boolean;
  error: string;
  totalQuestions: number;
}

const MultiSelectStep = ({
  selectedOptions,
  onToggle,
  onNext,
  onBack,
  isSubmitting,
  error,
  totalQuestions,
}: MultiSelectStepProps) => {
  const selectionCount = selectedOptions.length;
  const isMaxSelected = selectionCount >= 5;

  return (
    <div className="multi-select-step">
      <div className="question-progress">
        <span>Soru 1 / {totalQuestions}</span>
      </div>

      {error && <p className="register-error">{error}</p>}

      <div className="multi-select-card">
        <p className="question-text">Soru 1: 5 seçenek belirleyin</p>
        <p className="multi-select-count">
          Seçilen: {selectionCount} / 5
        </p>
        
        <div className="multi-select-grid">
          {MULTI_SELECT_OPTIONS.map((option) => {
            const isSelected = selectedOptions.includes(option);
            const isDisabled = isSubmitting || (!isSelected && isMaxSelected);
            
            return (
              <label
                key={option}
                className={`multi-select-option ${isSelected ? 'multi-select-option--selected' : ''} ${isDisabled && !isSelected ? 'multi-select-option--disabled' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => onToggle(option)}
                  disabled={isDisabled}
                  className="multi-select-checkbox"
                />
                <span className="multi-select-label">{option}</span>
              </label>
            );
          })}
        </div>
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
        <FramedButton
          onClick={onNext}
          disabled={isSubmitting || selectionCount !== 5}
          className="register-submit-btn"
        >
          İlerle
        </FramedButton>
      </div>
    </div>
  );
};

export { MULTI_SELECT_OPTIONS };
export default MultiSelectStep;

