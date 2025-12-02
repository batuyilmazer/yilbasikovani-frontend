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
              <button
                key={optIndex}
                type="button"
                className={`question-option ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelect(optionValue)}
                disabled={isSubmitting}
              >
                {option}
              </button>
            );
          })}
        </div>
      </div>

      <div className="question-navigation">
        <button
          type="button"
          className="question-back-btn"
          onClick={onBack}
          disabled={isSubmitting}
        >
          Geri
        </button>
        <button
          type="button"
          className="question-next-btn"
          onClick={onNext}
          disabled={isSubmitting}
        >
          {isLastQuestion
            ? isSubmitting
              ? 'Kayıt yapılıyor...'
              : 'Hesap Oluştur'
            : 'İlerle'}
        </button>
      </div>
    </div>
  );
};

export default QuestionStep;

