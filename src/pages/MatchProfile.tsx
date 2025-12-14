import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getMatchInfo } from '../api/match';
import { type MatchedParticipant } from '../api/types';
import './MatchProfile.css';

function MatchProfile() {
  const [matchedParticipant, setMatchedParticipant] = useState<MatchedParticipant | null>(null);
  const [blend, setBlend] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchMatchInfo = async () => {
      try {
        const { matchedParticipant, blend } = await getMatchInfo();
        setMatchedParticipant(matchedParticipant);
        setBlend(blend);
      } catch (err) {
        console.error('Eşleşme bilgisi alınamadı:', err);
        setError('Eşleşme bilgisi alınamadı. Lütfen tekrar deneyin.');
      } finally {
        setLoading(false);
      }
    };
    fetchMatchInfo();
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
          <p className="match-profile-name">
            {matchedParticipant.firstName} {matchedParticipant.lastName}
          </p>
          
          <div className="match-profile-blend">
            <span className="match-profile-blend-label">Uyumluluk</span>
            <div className="match-profile-blend-bar">
              <div 
                className="match-profile-blend-fill" 
                style={{ width: `${Math.round(blend * 100)}%` }}
              />
            </div>
            <span className="match-profile-blend-value">%{Math.round(blend * 100)}</span>
          </div>
          
          <Link to="/discovery-questions" className="match-profile-discovery-btn">
            Keşif Soruları
          </Link>
        </div>
      )}
    </div>
  );
}

export default MatchProfile;

