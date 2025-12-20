import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import modalboxSvg from '../assets/modalbox.svg';
import { FramedButton } from './ui/FramedButton';
import './AnnouncementModal.css';

const ANNOUNCEMENT_KEY = 'announcement_shown_v1';

interface AnnouncementModalProps {
  title?: string;
  content?: React.ReactNode;
}

export function AnnouncementModal({ 
  title = "Duyuru",
  content 
}: AnnouncementModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    // Sadece landing (/) veya home (/home) sayfalarında kontrol et
    const isLandingOrHome = location.pathname === '/' || location.pathname === '/home';
    
    if (!isLandingOrHome) {
      return;
    }

    // localStorage'dan kontrol et
    // Siteyi kapatıp açınca localStorage temizlenmez, bu yüzden bir daha gösterilmez
    // Eğer her girişte gösterilmesini istiyorsanız, bu kontrolü kaldırın veya
    // sessionStorage kullanın (site kapatıldığında temizlenir)
    const hasSeenAnnouncement = localStorage.getItem(ANNOUNCEMENT_KEY);
    
    // Eğer daha önce gösterilmemişse, göster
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
    // localStorage'a kaydet - bir daha gösterme
    // Siteyi kapatıp açınca da gösterilmeyecek (localStorage kalıcı)
    localStorage.setItem(ANNOUNCEMENT_KEY, 'true');
  };

  // Eğer içerik yoksa, varsayılan dummy içerik göster
  const defaultContent = (
    <div className="announcement-content">
      <p>dummy text</p>
    </div>
  );

  if (!isOpen) return null;

  return (
    <div className="announcement-modal-backdrop" onClick={handleClose}>
      <div className="announcement-modal-container" onClick={(e) => e.stopPropagation()}>
        <img 
          src={modalboxSvg} 
          alt="Modal frame" 
          className="announcement-modal-frame"
        />
        <div className="announcement-modal-content">
          {title && <h2 className="announcement-modal-title">{title}</h2>}
          <button 
            className="announcement-modal-close" 
            onClick={handleClose} 
            aria-label="Kapat"
          >
            ×
          </button>
          <div className="announcement-modal-body">
            {content || defaultContent}
          </div>
          <div className="announcement-modal-actions">
            <FramedButton onClick={handleClose} variant="primary">
              Anladım
            </FramedButton>
          </div>
        </div>
      </div>
    </div>
  );
}

