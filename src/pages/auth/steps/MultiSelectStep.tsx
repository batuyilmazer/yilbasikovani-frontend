import { useRef, useCallback, useEffect } from 'react';
import FramedButton from '../../../components/ui/FramedButton/FramedButton';
import { onActivationKey } from '../../../utils/a11y';
import { MULTI_SELECT_COUNT, MULTI_SELECT_OPTIONS } from '../registrationQuestions';
import './MultiSelectStep.css';


// Each row is repeated so it can scroll "infinitely"; scrolling starts at the middle copy.
const DUPLICATE_COUNT = 27;
const START_COPY_INDEX = 13;

// Split options into 5 rows of 10
const ROWS = [
  MULTI_SELECT_OPTIONS.slice(0, 10),
  MULTI_SELECT_OPTIONS.slice(10, 20),
  MULTI_SELECT_OPTIONS.slice(20, 30),
  MULTI_SELECT_OPTIONS.slice(30, 40),
  MULTI_SELECT_OPTIONS.slice(40, 50),
];

interface MultiSelectStepProps {
  selectedOptions: string[];
  onToggle: (option: string) => void;
  onNext: () => void;
  onBack: () => void;
  isSubmitting: boolean;
  error: string;
}

const MultiSelectStep = ({
  selectedOptions,
  onToggle,
  onNext,
  onBack,
  isSubmitting,
  error,
}: MultiSelectStepProps) => {
  const selectionCount = selectedOptions.length;
  const isMaxSelected = selectionCount >= MULTI_SELECT_COUNT;
  const scrollRef = useRef<HTMLDivElement>(null);


  // Initialize scroll position to the middle
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      // Start at the middle copy
      const segmentWidth = el.scrollWidth / DUPLICATE_COUNT;
      el.scrollLeft = segmentWidth * START_COPY_INDEX;
    }
  }, []);

  // Handle infinite scroll loop
  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;

    const segmentWidth = el.scrollWidth / DUPLICATE_COUNT;

    // If scrolled past 21/27 (going right), jump back 12 segments to middle
    if (el.scrollLeft >= segmentWidth * 21) {
      el.scrollLeft = el.scrollLeft - segmentWidth * 12;
    }
    // If scrolled below 6/27 (going left), jump forward 12 segments to middle
    else if (el.scrollLeft <= segmentWidth * 6) {
      el.scrollLeft = el.scrollLeft + segmentWidth * 12;
    }
  }, []);

  // Handle wheel event: convert vertical scrolling to horizontal scrolling
  // Use native event listener with passive: false to ensure preventDefault works
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      // Always prevent default if there's any vertical scrolling component
      if (e.deltaY !== 0) {
        e.preventDefault();
        e.stopPropagation();
        // Convert vertical scroll to horizontal scroll
        el.scrollLeft += e.deltaY;
        // Also prevent any momentum scrolling by stopping propagation
        return false;
      }
    };

    // Use capture phase to catch events early
    el.addEventListener('wheel', handleWheel, { passive: false, capture: true });

    return () => {
      el.removeEventListener('wheel', handleWheel, true);
    };
  }, []);

  // Only the copy the row starts scrolled to is exposed to keyboard and screen readers;
  // the other copies exist for the infinite-scroll effect.
  const renderOption = (option: { label: string; value: string }, copyIndex: number) => {
    const isPrimaryCopy = copyIndex === START_COPY_INDEX;
    const isSelected = selectedOptions.includes(option.value);
    const isDisabled = isSubmitting || (!isSelected && isMaxSelected);

    const handleClick = () => {
      if (!isDisabled) {
        onToggle(option.value);
      }
    };

    return (
      <div
        key={`copy${copyIndex}-${option.value}`}
        role="checkbox"
        aria-checked={isSelected}
        aria-disabled={isDisabled}
        aria-hidden={isPrimaryCopy ? undefined : true}
        tabIndex={isPrimaryCopy && !isDisabled ? 0 : -1}
        onClick={handleClick}
        onKeyDown={onActivationKey(handleClick)}
        className={`multi-select-option ${isSelected ? 'multi-select-option--selected' : ''} ${isDisabled && !isSelected ? 'multi-select-option--disabled' : ''}`}
      >
        <span className="multi-select-label">{option.label}</span>
      </div>
    );
  };

  // Render a single row with 27x duplicated content for seamless infinite scroll
  const renderRow = (row: typeof MULTI_SELECT_OPTIONS, rowIndex: number) => (
    <div key={`row-${rowIndex}`} className="multi-select-row">
      {Array.from({ length: DUPLICATE_COUNT }, (_, copyIndex) =>
        row.map((option) => renderOption(option, copyIndex))
      )}
    </div>
  );

  return (
    <div className="multi-select-step">
      {error && <p className="register-error">{error}</p>}

      <div className="multi-select-card">
        <img
          src="/images/text_hobilerin.webp" width={1312} height={941} decoding="async"
          alt="Hobilerin"
          className="register-title-image"
        />
        <p className="multi-select-count">
          Seçilen: {selectionCount} / {MULTI_SELECT_COUNT}
        </p>

        <div
          ref={scrollRef}
          className="multi-select-scroll-wrapper"
          onScroll={handleScroll}
        >
          <div className="multi-select-scroll-content">
            {ROWS.map((row, rowIndex) => renderRow(row, rowIndex))}
          </div>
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
          disabled={isSubmitting || selectionCount !== MULTI_SELECT_COUNT}
          className="register-submit-btn"
        >
          İlerle
        </FramedButton>
      </div>
    </div>
  );
};

export default MultiSelectStep;
