import FramedOption from '../../../components/ui/FramedOption/FramedOption';
import FramedButton from '../../../components/ui/FramedButton/FramedButton';

// Option can be a string (text only) or an object with text and/or image
export type QuestionOption = string | {
  text?: string;
  image: string;
};

interface Question {
  id: number;
  text: string;
  options: QuestionOption[];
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
  errorSubMessage?: string;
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
  errorSubMessage,
}: QuestionStepProps) => {
  return (
    <div className="question-step">
      <div className="question-progress">
        <span>Soru {questionIndex + 1} / {totalQuestions}</span>
      </div>

      {error && (
        <div>
          <p className="register-error register-error-large">{error}</p>
          {errorSubMessage && (
            <p className="register-error-sub">{errorSubMessage}</p>
          )}
        </div>
      )}

      <div className="question-card">
        <p className="question-text">{question.text}</p>
        <div className="question-options">
          {question.options && question.options.length > 0 ? (
            question.options.map((option, optIndex) => {
              const optionValue = optIndex + 1;
              const isSelected = selectedOption === optionValue;
              
              // Handle both string and object options
              const optionText = typeof option === 'string' ? option : option.text || '';
              const optionImage = typeof option === 'string' ? undefined : option.image;
              
              return (
                <FramedOption
                  key={`${question.id}-option-${optIndex}`}
                  onClick={() => onSelect(optionValue)}
                  disabled={isSubmitting}
                  selected={isSelected}
                  image={optionImage}
                >
                  {optionText}
                </FramedOption>
              );
            })
          ) : (
            <p>Bu soru için seçenek bulunmamaktadır.</p>
          )}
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

