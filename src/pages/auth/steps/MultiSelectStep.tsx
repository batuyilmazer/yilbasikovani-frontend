import { memo, useRef, useCallback, useEffect, useMemo } from 'react';
import FramedButton from '../../../components/ui/FramedButton/FramedButton';
import { onActivationKey } from '../../../utils/a11y';
import { HOBBIES, HOBBY_MAX, HOBBY_MIN, type Hobby } from '../registrationQuestions';
import './MultiSelectStep.css';

// Each row is repeated so it can scroll "infinitely"; scrolling starts at the middle copy.
const DUPLICATE_COUNT = 27;
const START_COPY_INDEX = 13;

// Always 5 rows; more hobbies make the rows longer, not more numerous.
const ROW_COUNT = 5;
const ROW_LENGTH = Math.ceil(HOBBIES.length / ROW_COUNT);
const ROWS: Hobby[][] = Array.from({ length: ROW_COUNT }, (_, row) =>
  HOBBIES.slice(row * ROW_LENGTH, (row + 1) * ROW_LENGTH)
);

interface HobbyOptionProps {
  option: Hobby;
  isPrimaryCopy: boolean;
  isSelected: boolean;
  /** Only the primary copy carries it; the other copies are dimmed by the container class. */
  isDisabled: boolean;
  onToggle: (key: string) => void;
}

// Only the copy the row starts scrolled to is exposed to keyboard and screen readers;
// the other copies exist for the infinite-scroll effect.
const HobbyOption = memo(({ option, isPrimaryCopy, isSelected, isDisabled, onToggle }: HobbyOptionProps) => {
  const handleClick = () => onToggle(option.key);

  return (
    <div
      role="checkbox"
      aria-checked={isSelected}
      aria-disabled={isPrimaryCopy ? isDisabled : undefined}
      aria-hidden={isPrimaryCopy ? undefined : true}
      tabIndex={isPrimaryCopy && !isDisabled ? 0 : -1}
      onClick={handleClick}
      onKeyDown={onActivationKey(handleClick)}
      className={`multi-select-option${isSelected ? ' multi-select-option--selected' : ''}`}
    >
      <span className="multi-select-label">{option.label}</span>
    </div>
  );
});

interface HobbyRowCopyProps {
  row: Hobby[];
  isPrimaryCopy: boolean;
  /** Selected keys of this row, comma-joined, so a copy whose selection did not change skips rendering. */
  selectedKeys: string;
  /** Only passed to the primary copy, so reaching the limit re-renders one copy per row, not all 27. */
  isLocked: boolean;
  /** Primary copy only: while submitting, selected hobbies cannot be removed either. */
  isSubmitting: boolean;
  onToggle: (key: string) => void;
}

// One copy of a row; each row repeats it DUPLICATE_COUNT times for seamless infinite scroll.
const HobbyRowCopy = memo(
  ({ row, isPrimaryCopy, selectedKeys, isLocked, isSubmitting, onToggle }: HobbyRowCopyProps) => {
    const selected = new Set(selectedKeys.split(','));
    return row.map((option) => {
      const isSelected = selected.has(option.key);
      return (
        <HobbyOption
          key={option.key}
          option={option}
          isPrimaryCopy={isPrimaryCopy}
          isSelected={isSelected}
          isDisabled={isSubmitting || (isLocked && !isSelected)}
          onToggle={onToggle}
        />
      );
    });
  }
);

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
  const isMaxSelected = selectionCount >= HOBBY_MAX;
  const enough = selectionCount >= HOBBY_MIN;
  const scrollRef = useRef<HTMLDivElement>(null);
  // Locked: unselected hobbies cannot be picked (limit reached, or submitting).
  const isLocked = isSubmitting || isMaxSelected;

  const selectedKeysByRow = useMemo(() => {
    const selected = new Set(selectedOptions);
    return ROWS.map((row) =>
      row
        .filter((option) => selected.has(option.key))
        .map((option) => option.key)
        .join(',')
    );
  }, [selectedOptions]);

  // One toggle for every option, stable across renders so the memoized rows and options
  // re-render only when their own selection changes. It reads the latest props from a ref.
  const latest = useRef({ onToggle, selectedOptions, isSubmitting, isMaxSelected });
  useEffect(() => {
    latest.current = { onToggle, selectedOptions, isSubmitting, isMaxSelected };
  });
  const toggle = useCallback((key: string) => {
    const { onToggle, selectedOptions, isSubmitting, isMaxSelected } = latest.current;
    if (isSubmitting || (isMaxSelected && !selectedOptions.includes(key))) return;
    onToggle(key);
  }, []);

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

  return (
    <div className="multi-select-step">
      {error && <p className="register-error">{error}</p>}

      <div className="multi-select-card">
        <img
          src="/images/text_hobilerin.webp"
          width={1312}
          height={941}
          decoding="async"
          alt="Hobilerin"
          className="register-title-image"
        />
        {/* Below the minimum, the count also says how many are needed. */}
        <p className="multi-select-count">
          Seçilen: {selectionCount} / {HOBBY_MAX}
          {!enough && ` · en az ${HOBBY_MIN}`}
        </p>

        <div ref={scrollRef} className="multi-select-scroll-wrapper" onScroll={handleScroll}>
          <div
            className={`multi-select-scroll-content${isLocked ? ' multi-select-scroll-content--locked' : ''}`}
          >
            {ROWS.map((row, rowIndex) => (
              <div key={`row-${rowIndex}`} className="multi-select-row">
                {Array.from({ length: DUPLICATE_COUNT }, (_, copyIndex) => {
                  const isPrimaryCopy = copyIndex === START_COPY_INDEX;
                  return (
                    <HobbyRowCopy
                      key={copyIndex}
                      row={row}
                      isPrimaryCopy={isPrimaryCopy}
                      selectedKeys={selectedKeysByRow[rowIndex]}
                      isLocked={isPrimaryCopy && isLocked}
                      isSubmitting={isPrimaryCopy && isSubmitting}
                      onToggle={toggle}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="register-navigation">
        <button type="button" className="register-back-btn" onClick={onBack} disabled={isSubmitting}>
          &lt; Geri
        </button>
        <FramedButton onClick={onNext} disabled={isSubmitting || !enough} className="register-submit-btn">
          İlerle
        </FramedButton>
      </div>
    </div>
  );
};

export default MultiSelectStep;
