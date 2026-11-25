import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import frameCheckboxSvg from '../assets/frameCheckbox.svg';
import './AnnouncementModal.css';

const ANNOUNCEMENT_KEY = 'announcement_shown_v1';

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

  const handleModalClick = (e: React.MouseEvent<HTMLImageElement>) => {
    e.stopPropagation(); // Container ve backdrop'in onClick'lerini engelle
    e.preventDefault(); // Varsayılan davranışı engelle
    // Modal içeriğine tıklandığında linki aç
    window.open('https://x.com/ituacmsc/status/2002393614010159218', '_blank', 'noopener,noreferrer');
  };

  if (!isOpen) return null;

  return (
    <div className="announcement-modal-backdrop" onClick={handleClose}>
      <div 
        className="announcement-modal-container"
        onClick={(e) => {
          // Container'a tıklandığında backdrop'e yayılmasını engelle
          e.stopPropagation();
        }}
      >
        <img 
          src="/images/etkinlik4x5.webp" width={2000} height={2500} decoding="async" 
          alt="Modal frame" 
          className="announcement-modal-frame"
          onClick={handleModalClick}
          style={{ cursor: 'pointer' }}
        />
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

