import { useState, useEffect, useId, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import frameCheckboxSvg from '../assets/frameCheckbox.svg';
import { closeOnBackdropClick, useModalBehavior } from '../hooks/useModalBehavior';
import './ChatAnnouncementModal.css';

import { CHAT_NOTICE } from '../config/event';

const CHAT_ANNOUNCEMENT_KEY = CHAT_NOTICE.storageKey;

interface ChatAnnouncementModalProps {
  title?: string;
  content?: React.ReactNode;
}

export function ChatAnnouncementModal({ 
  title = "Duyuru",
  content 
}: ChatAnnouncementModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    // Sadece chat (/chat) sayfasında kontrol et
    const isChatPage = location.pathname === '/chat';
    
    if (!isChatPage) {
      return;
    }

    // sessionStorage'dan kontrol et
    // Siteyi kapatıp açınca sessionStorage temizlenir, bu yüzden her yeni oturumda gösterilir
    const hasSeenAnnouncement = sessionStorage.getItem(CHAT_ANNOUNCEMENT_KEY);
    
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
    sessionStorage.setItem(CHAT_ANNOUNCEMENT_KEY, 'true');
  };

  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useModalBehavior(isOpen, handleClose, dialogRef);

  if (!isOpen) return null;

  return (
    <div className="chat-announcement-modal-backdrop" role="presentation" onClick={closeOnBackdropClick(handleClose)}>
      <div
        ref={dialogRef}
        className="chat-announcement-modal-container"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
      >
        <div className="chat-announcement-modal-content">
          <button 
            className="chat-announcement-modal-close" 
            onClick={handleClose} 
            aria-label="Kapat"
          >
            <img 
              src={frameCheckboxSvg} 
              alt="" 
              className="chat-announcement-modal-close-bg"
            />
            <span className="chat-announcement-modal-close-icon">×</span>
          </button>
          {title && (
            <h2 id={titleId} className="chat-announcement-modal-title">
              {title}
            </h2>
          )}
          <div className="chat-announcement-modal-body">
            {content}
          </div>
        </div>
      </div>
    </div>
  );
}

