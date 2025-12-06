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
        setNextPhase(nextPhase as AppState);
        setTargetDate(targetDate);
      } catch (error) {
        console.error('Status alınamadı:', error);
      } finally {
        setStatusLoading(false);
      }
    };
    fetchStatus();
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

      // Eğer kalan süre 1 saatten azsa (3600 saniye), dakika ve saniye göster
      if (totalSeconds <= 3600) {
        const text = `${String(minutes).padStart(2, '0')}dk ${String(seconds).padStart(2, '0')}sn`;
        setCountdownText(text);
      } else {
        // 1 saatten fazlaysa sadece gün ve saat göster
        const text = `${String(days).padStart(2, '0')}gün ${String(hours).padStart(2, '0')}saat`;
        setCountdownText(text);
      }
    };

    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [targetDate]);

  const getNextPhaseLabel = (phase: AppState | null): string => {
    if (!phase) return '';
    
    switch (phase) {
      case 'REGISTRATION_CLOSED':
        return 'Kayıtların kapanmasına:';
      case 'MATCHED_PHASE':
        return 'Eşleştirmelerin yapılmasına:';
      case 'DELIVERY_AND_CHAT_PHASE':
        return 'Hediyeleşme aşamasına:';
      case 'OVER':
        return 'Etkinliğin bitmesine:';
      default:
        return 'Sonraki Aşama:';
    }
  };

  if (statusLoading) {
    return (
      <div className="countdown-skeleton-group">
        <div className="countdown-countdown countdown-skeleton" />
      </div>
    );
  }

  if (!status || !nextPhase || !countdownText || !countdownValues) {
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
    if (!countdownValues) return null;

    const { days, hours, minutes, seconds } = countdownValues;
    const totalSeconds = days * 86400 + hours * 3600 + minutes * 60 + seconds;

    // Eğer kalan süre 1 saatten azsa, dakika ve saniye göster
    if (totalSeconds <= 3600) {
      return (
        <>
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
    } else {
      // 1 saatten fazlaysa sadece gün ve saat göster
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
        </>
      );
    }
  };

  return (
    <>
      <span className="countdown-countdown-label">
        {getNextPhaseLabel(nextPhase)}
      </span>
      <div className="countdown-countdown">
        <div className="countdown-countdown-value">
          {renderCountdownValue()}
        </div>
      </div>
    </>
  );
}

export default Countdown;

