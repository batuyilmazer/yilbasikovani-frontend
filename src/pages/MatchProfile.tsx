import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getMatchInfo } from '../api/match';
import { type MatchedParticipant } from '../api/types';
import './MatchProfile.css';

function MatchProfile() {
  const [matchedParticipant, setMatchedParticipant] = useState<MatchedParticipant | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchMatchInfo = async () => {
      try {
        const participant = await getMatchInfo();
        setMatchedParticipant(participant);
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
        </div>
      )}
    </div>
  );
}

export default MatchProfile;

