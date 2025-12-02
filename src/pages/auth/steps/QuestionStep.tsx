import FramedOption from '../../../components/ui/FramedOption/FramedOption';
import FramedButton from '../../../components/ui/FramedButton/FramedButton';

interface Question {
  id: number;
  text: string;
  options: string[];
}

interface QuestionStepProps {
  question: Question;
  questionIndex: number;
  totalQuestions: number;
  selectedOption: number;
  onSelect: (optionValue: number) => void;
  onNext: () => void;
  onBack: () => void;
  isLastQuestion: boolean;
  isSubmitting: boolean;
  error: string;
}

const QuestionStep = ({
  question,
  questionIndex,
  totalQuestions,
  selectedOption,
  onSelect,
  onNext,
  onBack,
  isLastQuestion,
  isSubmitting,
  error,
}: QuestionStepProps) => {
  return (
    <div className="question-step">
      <div className="question-progress">
        <span>Soru {questionIndex + 1} / {totalQuestions}</span>
      </div>

      {error && <p className="register-error">{error}</p>}

      <div className="question-card">
        <p className="question-text">{question.text}</p>
        <div className="question-options">
          {question.options.map((option, optIndex) => {
            const optionValue = optIndex + 1;
            const isSelected = selectedOption === optionValue;
            return (
              <FramedOption
                key={optIndex}
                onClick={() => onSelect(optionValue)}
                disabled={isSubmitting}
                selected={isSelected}
              >
                {option}
              </FramedOption>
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
          disabled={isSubmitting}
          className="register-submit-btn"
        >
          {isLastQuestion
            ? isSubmitting
              ? 'Kayıt yapılıyor...'
              : 'Hesap Oluştur'
            : 'İlerle'}
        </FramedButton>
      </div>
    </div>
  );
};

export default QuestionStep;

