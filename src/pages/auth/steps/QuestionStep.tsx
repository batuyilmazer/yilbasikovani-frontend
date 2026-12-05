import FramedOption from '../../../components/ui/FramedOption/FramedOption';
import FramedButton from '../../../components/ui/FramedButton/FramedButton';
import { mediaKind } from '../optionMedia';

/**
 * An option is text only, text and/or an image, or a media file (image, gif or video, picked by
 * its extension) with a label that names it for screen readers and stands in if it fails to load.
 */
export type QuestionOption =
  | string
  | {
      text?: string;
      image: string;
    }
  | {
      media: string;
      label: string;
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
  isSubmitting,
  error,
}: QuestionStepProps) => {
  return (
    <div className="question-step">
      <div className="question-progress">
        <span>
          Soru {questionIndex + 1} / {totalQuestions}
        </span>
      </div>

      {error && <p className="register-error register-error-large">{error}</p>}

      <div className="question-card">
        <p className="question-text">{question.text}</p>
        <div className="question-options">
          {question.options && question.options.length > 0 ? (
            question.options.map((option, optIndex) => {
              const optionValue = optIndex + 1;
              const isSelected = selectedOption === optionValue;

              const key = `${question.id}-option-${optIndex}`;
              if (typeof option !== 'string' && 'media' in option) {
                const kind = mediaKind(option.media);
                return (
                  <FramedOption
                    key={key}
                    onClick={() => onSelect(optionValue)}
                    disabled={isSubmitting}
                    selected={isSelected}
                    image={kind === 'image' ? option.media : undefined}
                    video={kind === 'video' ? option.media : undefined}
                    label={option.label}
                  />
                );
              }

              const optionText = typeof option === 'string' ? option : option.text || '';
              const optionImage = typeof option === 'string' ? undefined : option.image;

              return (
                <FramedOption
                  key={key}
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
        <button type="button" className="register-back-btn" onClick={onBack} disabled={isSubmitting}>
          &lt; Geri
        </button>
        <FramedButton onClick={onNext} disabled={isSubmitting} className="register-submit-btn">
          İlerle
        </FramedButton>
      </div>
    </div>
  );
};

export default QuestionStep;
