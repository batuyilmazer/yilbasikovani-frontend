import { useRef, useCallback, useEffect } from 'react';
import FramedButton from '../../../components/ui/FramedButton/FramedButton';
import './MultiSelectStep.css';

// 50 options with label -> value mapping
const MULTI_SELECT_OPTIONS: { label: string; value: string }[] = [
  { label: 'Edebiyat & Kitap', value: 'A' },
  { label: 'Fantastik/Sci-Fi', value: 'B' },
  { label: 'Sanat & Tasarım', value: 'C' },
  { label: 'Film & Sinema', value: 'D' },
  { label: 'Dizi & Streaming', value: 'E' },
  { label: 'Konsol Oyunları', value: 'F' },
  { label: 'PC Oyunları', value: 'G' },
  { label: 'Yazılım & Kodlama', value: 'H' },
  { label: 'Donanım & Aksesuar', value: 'I' },
  { label: 'Kahve Kültürü', value: 'J' },
  { label: 'Mutfak & Yemek Yapma', value: 'K' },
  { label: 'Alternatif Müzik', value: 'L' },
  { label: 'Klasik Müzik & Caz', value: 'M' },
  { label: 'Spor & Fitness', value: 'N' },
  { label: 'Doğa Yürüyüşü (Trekking)', value: 'O' },
  { label: 'Fotoğrafçılık', value: 'P' },
  { label: 'Finans & Yatırım', value: 'Q' },
  { label: 'Gönüllülük Faaliyetleri', value: 'R' },
  { label: 'Yoga & Meditasyon', value: 'S' },
  { label: 'Bisiklete Binmek', value: 'T' },
  { label: 'Satranç & Strateji Oyunları', value: 'U' },
  { label: 'Kış Sporları', value: 'V' },
  { label: 'Tiyatro', value: 'W' },
  { label: 'Masa Oyunları', value: 'X' },
  { label: 'Yabancı Dil Öğrenme', value: 'Y' },
  { label: 'Tarih & Politika', value: 'Z' },
  { label: 'Enstrüman Çalmak', value: 'a' },
  { label: 'Mitoloji', value: 'b' },
  { label: 'Örgü / El Sanatları', value: 'c' },
  { label: 'Kampçılık', value: 'd' },
  { label: 'Bitki Bakımı', value: 'e' },
  { label: 'Formula 1', value: 'f' },
  { label: 'Dans', value: 'g' },
  { label: 'Astronomi ve Uzay', value: 'h' },
  { label: 'Koleksiyonculuk', value: 'i' },
  { label: 'Minyatür Arabalar', value: 'j' },
  { label: 'Dijital Çizim / İllüstrasyon', value: 'k' },
  { label: 'Sanal Gerçeklik (VR)', value: 'l' },
  { label: 'Blokzincir / Kripto', value: 'm' },
  { label: 'Robotik', value: 'n' },
  { label: 'E-Spor', value: 'o' },
  { label: 'Hızlı Okuma', value: 'p' },
  { label: 'Vücut Geliştirme / Fitness', value: 'q' },
  { label: 'Gurme Gezileri', value: 'r' },
  { label: 'Moda Tasarımı', value: 's' },
  { label: 'Yapay Zeka (AI)', value: 't' },
  { label: 'Webtoon / Çizgi Roman', value: 'u' },
  { label: 'Tarihi Filmler / Belgesel', value: 'v' },
  { label: 'Tenis / Raket Sporları', value: 'w' },
  { label: 'Öğrenci Kulüpleri Aktiviteleri', value: 'x' },
];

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
  totalQuestions: number;
}

const MultiSelectStep = ({
  selectedOptions,
  onToggle,
  onNext,
  onBack,
  isSubmitting,
  error,
  totalQuestions: _totalQuestions,
}: MultiSelectStepProps) => {
  const selectionCount = selectedOptions.length;
  const isMaxSelected = selectionCount >= 5;
  const scrollRef = useRef<HTMLDivElement>(null);

  // Number of times to duplicate content (27x for smoother infinite scroll)
  const DUPLICATE_COUNT = 27;

  // Initialize scroll position to the middle
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      // Start at middle (13/27 ≈ 48%)
      const segmentWidth = el.scrollWidth / DUPLICATE_COUNT;
      el.scrollLeft = segmentWidth * 13;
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

  const renderOption = (option: { label: string; value: string }, keyPrefix: string) => {
    const isSelected = selectedOptions.includes(option.value);
    const isDisabled = isSubmitting || (!isSelected && isMaxSelected);

    const handleClick = () => {
      if (!isDisabled) {
        onToggle(option.value);
      }
    };

    return (
      <div
        key={`${keyPrefix}-${option.value}`}
        role="checkbox"
        aria-checked={isSelected}
        onClick={handleClick}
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
        row.map((option) => renderOption(option, `copy${copyIndex}`))
      )}
    </div>
  );

  return (
    <div className="multi-select-step">
      {error && <p className="register-error">{error}</p>}

      <div className="multi-select-card">
        <img
          src="/images/text_hobilerin.png"
          alt="Hobilerin"
          className="register-title-image"
        />
        <p className="multi-select-count">
          Seçilen: {selectionCount} / 5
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
