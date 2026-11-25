import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import frameCheckboxSvg from '../assets/frameCheckbox.svg';
import { closeOnBackdropClick, useModalBehavior } from '../hooks/useModalBehavior';
import './AnnouncementModal.css';

import { EVENT_ANNOUNCEMENT } from '../config/event';

const ANNOUNCEMENT_KEY = EVENT_ANNOUNCEMENT.storageKey;

export function AnnouncementModal() {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    // Sadece landing (/) veya home (/home) sayfalarında kontrol et
    const isLandingOrHome = location.pathname === '/' || location.pathname === '/home';
    
    if (!isLandingOrHome) {
      return;
    }

    // sessionStorage'dan kontrol et
    // Siteyi kapatıp açınca sessionStorage temizlenir, bu yüzden her yeni oturumda gösterilir
    const hasSeenAnnouncement = sessionStorage.getItem(ANNOUNCEMENT_KEY);
    
    // Eğer bu oturumda gösterilmemişse, göster
    if (!hasSeenAnnouncement) {
      // Kısa bir gecikme ile göster (sayfa yüklenmesi için)
      const timer = setTimeout(() => {
        setIsOpen(true);
      }, 500);
      
      return () => clearTimeout(timer);
    }
  }, [location.pathname]); // Pathname değiştiğinde kontrol et

  const handleClose = () => {
    setIsOpen(false);
    // sessionStorage'a kaydet - bu oturumda bir daha gösterme
    // Siteyi kapatıp açınca sessionStorage temizlenir, tekrar gösterilir
    sessionStorage.setItem(ANNOUNCEMENT_KEY, 'true');
  };

  const dialogRef = useRef<HTMLDivElement>(null);
  useModalBehavior(isOpen, handleClose, dialogRef);

  if (!isOpen) return null;

  return (
    <div className="announcement-modal-backdrop" role="presentation" onClick={closeOnBackdropClick(handleClose)}>
      <div
        ref={dialogRef}
        className="announcement-modal-container"
        role="dialog"
        aria-modal="true"
        aria-label={EVENT_ANNOUNCEMENT.image.alt}
        tabIndex={-1}
      >
        {/* The whole poster links to the event post */}
        <a
          href={EVENT_ANNOUNCEMENT.linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="announcement-modal-link"
        >
        <img 
          src={EVENT_ANNOUNCEMENT.image.src}
          width={EVENT_ANNOUNCEMENT.image.width}
          height={EVENT_ANNOUNCEMENT.image.height}
          decoding="async"
          alt={EVENT_ANNOUNCEMENT.image.alt}
          className="announcement-modal-frame"
        />
        </a>
        <div className="announcement-modal-content">
          <button 
            className="announcement-modal-close" 
            onClick={handleClose} 
            aria-label="Kapat"
          >
            <img 
              src={frameCheckboxSvg} 
              alt="" 
              className="announcement-modal-close-bg"
            />
            <span className="announcement-modal-close-icon">×</span>
          </button>
        </div>
      </div>
    </div>
  );
}

