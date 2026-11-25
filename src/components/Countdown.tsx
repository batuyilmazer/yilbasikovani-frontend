import { useState, useEffect } from 'react';
import { getStatus, getNextPhaseInfo } from '../api/status';
import { type AppStatus, type AppState } from '../api/types';
import './Countdown.css';

function Countdown() {
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [nextPhase, setNextPhase] = useState<AppState | null>(null);
  const [targetDate, setTargetDate] = useState<Date | null>(null);
  const [countdownText, setCountdownText] = useState<string | null>(null);
  const [countdownValues, setCountdownValues] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  } | null>(null);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const appStatus = await getStatus();
        setStatus(appStatus);

        const { nextPhase, targetDate } = getNextPhaseInfo(appStatus);
        setNextPhase(nextPhase);
        setTargetDate(targetDate);
      } catch (error) {
        console.error('Status alınamadı:', error);
      } finally {
        setStatusLoading(false);
      }
    };
    void fetchStatus();
  }, []);

  useEffect(() => {
    if (!targetDate) {
      setCountdownText(null);
      return;
    }

    const updateCountdown = () => {
      const now = new Date();
      const diffMs = targetDate.getTime() - now.getTime();

      if (diffMs <= 0) {
        setCountdownText('Süre doldu');
        setCountdownValues(null);
        return;
      }

      const totalSeconds = Math.floor(diffMs / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      setCountdownValues({ days, hours, minutes, seconds });

      // Gün 0'dan büyükse gün, saat ve dakika göster
      if (days > 0) {
        const text = `${String(days).padStart(2, '0')}gün ${String(hours).padStart(2, '0')}saat ${String(minutes).padStart(2, '0')}dk`;
        setCountdownText(text);
      } else {
        // Gün 0 olduğunda saat, dakika ve saniye göster
        const text = `${String(hours).padStart(2, '0')}saat ${String(minutes).padStart(2, '0')}dk ${String(seconds).padStart(2, '0')}sn`;
        setCountdownText(text);
      }
    };

    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [targetDate]);

  const getNextPhaseImage = (phase: AppState | null) => {
    if (!phase) return null;
    
    switch (phase) {
      case 'REGISTRATION_CLOSED':
      case 'MATCHED_PHASE':
        return { src: '/images/text_eslesmeyeKalan.webp', width: 2388, height: 491 };
      case 'DELIVERY_AND_CHAT_PHASE':
        return { src: '/images/text_hediyelesmeyeKalan.webp', width: 3068, height: 518 };
      case 'OVER':
        return { src: '/images/text_etkinliginBitimine.webp', width: 2676, height: 524 };
      default:
        return null;
    }
  };

  if (statusLoading) {
    return (
      <div className="countdown-skeleton-group">
        <div className="countdown-countdown countdown-skeleton" />
      </div>
    );
  }

  // Don't render if no status or nextPhase, but allow rendering even if countdownValues is null (for "Süre doldu" case)
  if (!status || !nextPhase || !countdownText) {
    return null;
  }

  // Sayıları render et
  const renderDigits = (value: number) => {
    const digits = String(value).padStart(2, '0');
    return digits.split('').map((digit, index) => (
      <span key={`digit-${index}`} className="countdown-digit">
        {digit}
      </span>
    ));
  };

  // Countdown değerlerini render et
  const renderCountdownValue = () => {
    // Süre dolduysa mesaj göster
    if (!countdownValues) {
      return (
        <div className="countdown-expired">
          {countdownText}
        </div>
      );
    }

    const { days, hours, minutes, seconds } = countdownValues;

    // Gün 0'dan büyükse gün, saat ve dakika göster
    if (days > 0) {
      return (
        <>
          <div className="countdown-time-unit">
            <div className="countdown-digits-container">
              {renderDigits(days)}
            </div>
            <span className="countdown-unit-label">gün</span>
          </div>
          <div className="countdown-time-unit">
            <div className="countdown-digits-container">
              {renderDigits(hours)}
            </div>
            <span className="countdown-unit-label">saat</span>
          </div>
          <div className="countdown-time-unit">
            <div className="countdown-digits-container">
              {renderDigits(minutes)}
            </div>
            <span className="countdown-unit-label">dk</span>
          </div>
        </>
      );
    } else {
      // Gün 0 olduğunda saat, dakika ve saniye göster
      return (
        <>
          <div className="countdown-time-unit">
            <div className="countdown-digits-container">
              {renderDigits(hours)}
            </div>
            <span className="countdown-unit-label">saat</span>
          </div>
          <div className="countdown-time-unit">
            <div className="countdown-digits-container">
              {renderDigits(minutes)}
            </div>
            <span className="countdown-unit-label">dk</span>
          </div>
          <div className="countdown-time-unit">
            <div className="countdown-digits-container">
              {renderDigits(seconds)}
            </div>
            <span className="countdown-unit-label">sn</span>
          </div>
        </>
      );
    }
  };

  const phaseImage = getNextPhaseImage(nextPhase);

  return (
    <>
      {phaseImage && (
        <img 
          src={phaseImage.src}
          width={phaseImage.width}
          height={phaseImage.height}
          decoding="async"
          alt="" 
          className="countdown-countdown-label"
        />
      )}
      <div className="countdown-countdown">
        <div className="countdown-countdown-value">
          {renderCountdownValue()}
        </div>
      </div>
    </>
  );
}

export default Countdown;

