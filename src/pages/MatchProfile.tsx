import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getMatchInfo } from '../api/match';
import { getStatus } from '../api/status';
import { type MatchedParticipant, type Campus, type AppStatus } from '../api/types';
import { FramedButton } from '../components/ui/FramedButton';
import './MatchProfile.css';

const getCampusImage = (campus: Campus): string => {
  const campusImageMap: Record<Campus, string> = {
    AYAZAGA: '/images/text_ayazaga.png',
    TASKSILA: '/images/text_taskisla.png',
    MACKA: '/images/text_macka.png',
    TUZLA: '/images/text_tuzla.png',
    GUMUSSUYU: '/images/text_gumussuyu.png',
  };
  return campusImageMap[campus] || '/images/text_ayazaga.png';
};

function MatchProfile() {
  const [matchedParticipant, setMatchedParticipant] = useState<MatchedParticipant | null>(null);
  const [blend, setBlend] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<AppStatus | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [matchInfo, appStatus] = await Promise.all([
          getMatchInfo(),
          getStatus(),
        ]);
        setMatchedParticipant(matchInfo.matchedParticipant);
        setBlend(matchInfo.blend);
        setStatus(appStatus);
      } catch (err) {
        console.error('Eşleşme bilgisi alınamadı:', err);
        setError('Eşleşme bilgisi alınamadı. Lütfen tekrar deneyin.');
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, []);

  if (loading) {
    return (
      <div className="match-profile-container">
        <div className="match-profile-loading">Yükleniyor...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="match-profile-container">
        <Link to="/home" className="match-profile-back-link">
          &lt; Geri
        </Link>
        <div className="match-profile-error">{error}</div>
      </div>
    );
  }

  return (
    <div className="match-profile-container">
      {/* Top-left back button */}
      <Link to="/home" className="match-profile-back-link">
        &lt; Geri
      </Link>

      {matchedParticipant && (
        <div className="match-profile-body">
          <div className="match-profile-content">
            <img 
              src="/images/text_matchininIsmi.png" 
              alt="İsim" 
              className="match-profile-label"
            />
            <p className="match-profile-name">
              {matchedParticipant.firstName} {matchedParticipant.lastName}
            </p>
            
            <img 
              src="/images/text_matchininKampusu.png" 
              alt="Kampüs" 
              className="match-profile-label"
            />
            <img 
              src={getCampusImage(matchedParticipant.campus)} 
              alt={matchedParticipant.campus} 
              className="match-profile-campus"
            />
            
            <div className="match-profile-blend">
              <img 
                src="/images/text_blendSkorunuz.png" 
                alt="Blend Skorunuz" 
                className="match-profile-blend-label"
              />
              <span className="match-profile-blend-value">
                {Math.round(blend * 100)}
                <span className="match-profile-blend-percent">%</span>
              </span>
            </div>
          </div>
          
          <div className="match-profile-buttons">
            {/* Chat Button - Only in DELIVERY_AND_CHAT_PHASE, primary variant, shown first */}
            {status && status.currentState === 'DELIVERY_AND_CHAT_PHASE' && (
              <FramedButton to="/chat" variant="primary" className="match-profile-chat-button">
                Mesajlaş
              </FramedButton>
            )}
            
            {/* Discovery Questions Button */}
            {status && status.currentState === 'DELIVERY_AND_CHAT_PHASE' ? (
              // In DELIVERY_AND_CHAT_PHASE: Discovery Questions is secondary
              <FramedButton to="/discovery-questions" variant="secondary">
                Keşif Soruları
              </FramedButton>
            ) : (
              // In MATCHED_PHASE: Discovery Questions is primary (only button visible)
              <FramedButton to="/discovery-questions" variant="primary">
                Keşif Soruları
              </FramedButton>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default MatchProfile;

