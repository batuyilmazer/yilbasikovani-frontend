import { useCallback, useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getMatchInfo } from '../api/match';
import { describeApiError } from '../api/errorMessages';
import { NO_MATCH_MESSAGE } from '../status/matchStatus';
import { type MatchedParticipant, type Campus } from '../api/types';
import { isFeatureOpen } from '../status/phaseConfig';
import { useAppStatus } from '../status/useAppStatus';
import { FramedButton } from '../components/ui/FramedButton';
import { useAuth } from '../contexts/useAuth';
import { useLiveRefresh } from '../live/useLiveRefresh';
import { useUnreadChatCount } from '../live/useUnreadChatCount';
import { UnreadPill } from '../components/UnreadPill';
import './MatchProfile.css';
import { reportError } from '../utils/reportError';

const CAMPUS_IMAGES: Record<Campus, { src: string; width: number; height: number }> = {
  AYAZAGA: { src: '/images/text_ayazaga.webp', width: 1280, height: 469 },
  TASKSILA: { src: '/images/text_taskisla.webp', width: 1176, height: 450 },
  MACKA: { src: '/images/text_macka.webp', width: 1000, height: 442 },
  TUZLA: { src: '/images/text_tuzla.webp', width: 896, height: 435 },
  GUMUSSUYU: { src: '/images/text_gumussuyu.webp', width: 1544, height: 476 },
};

const getCampusImage = (campus: Campus) => CAMPUS_IMAGES[campus] ?? CAMPUS_IMAGES.AYAZAGA;

function MatchProfile() {
  const [matchedParticipant, setMatchedParticipant] = useState<MatchedParticipant | null>(null);
  const [blend, setBlend] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { phase, loading: statusLoading } = useAppStatus();
  // Changes when the phase does; null while the first status is loading, so the match is
  // not fetched twice on open. 'unknown' if the status could not be loaded at all.
  const phaseKey = statusLoading ? null : (phase ?? 'unknown');
  const chatOpen = isFeatureOpen('chat', phase);
  const { isOfflineSession } = useAuth();
  const unread = useUnreadChatCount(chatOpen && !isOfflineSession && !!matchedParticipant);
  const loadedRef = useRef(false);

  const latestFetchRef = useRef(0);

  const fetchData = useCallback(async () => {
    const fetchId = ++latestFetchRef.current;
    const outdated = () => fetchId !== latestFetchRef.current;
    try {
      const matchInfo = await getMatchInfo();
      if (outdated()) return;
      setMatchedParticipant(matchInfo.matchedParticipant);
      setBlend(matchInfo.blend);
      setError('');
      loadedRef.current = true;
    } catch (err) {
      if (outdated()) return;
      reportError('match profile', err);
      // Keep showing an already loaded match; only a first load shows the error.
      if (!loadedRef.current)
        setError(
          describeApiError(err, {
            MATCH_NOT_FOUND: NO_MATCH_MESSAGE,
            PHASE_NOT_OPEN: 'Eşleşmeler henüz açıklanmadı. Açıklandığında burada göreceksin.',
          })
        );
    } finally {
      if (!outdated()) setLoading(false);
    }
  }, []);

  // Refetched whenever the phase changes: the backend may reveal more of the match
  // (e.g. at DELIVERY_AND_CHAT_PHASE), and a first failure gets another chance.
  useEffect(() => {
    if (phaseKey) void fetchData();
  }, [fetchData, phaseKey]);

  // The user can get a new partner; the resume covers a signal missed in the background.
  useLiveRefresh(fetchData, { events: ['match'], enabled: phaseKey !== null && !isOfflineSession });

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
              src="/images/text_matchininIsmi.webp"
              width={2796}
              height={480}
              decoding="async"
              alt="İsim"
              className="match-profile-label"
            />
            <p className="match-profile-name">
              {matchedParticipant.firstName} {matchedParticipant.lastName}
            </p>

            <img
              src="/images/text_matchininKampusu.webp"
              width={2796}
              height={525}
              decoding="async"
              alt="Kampüs"
              className="match-profile-label"
            />
            <img
              {...getCampusImage(matchedParticipant.campus)}
              decoding="async"
              alt={matchedParticipant.campus}
              className="match-profile-campus"
            />

            {blend !== undefined && (
              <div className="match-profile-blend">
                <img
                  src="/images/text_blendSkorunuz.webp"
                  width={2796}
                  height={443}
                  decoding="async"
                  alt="Blend Skorunuz"
                  className="match-profile-blend-label"
                />
                <span className="match-profile-blend-value">
                  {Math.round(blend * 100)}
                  <span className="match-profile-blend-percent">%</span>
                </span>
              </div>
            )}

            {/* Question 12 of the partner: only the gift buyer sees it. */}
            {matchedParticipant.giftAvoidance?.trim() && (
              <section className="match-profile-avoid" aria-labelledby="match-profile-avoid-title">
                <h2 id="match-profile-avoid-title" className="match-profile-avoid__title">
                  Hediyesinde kaçınman gerekenler
                </h2>
                <p className="match-profile-avoid__text">{matchedParticipant.giftAvoidance.trim()}</p>
              </section>
            )}
          </div>

          <div className="match-profile-buttons">
            {/* Chat Button - Only in DELIVERY_AND_CHAT_PHASE, primary variant, shown first */}
            {chatOpen && (
              <FramedButton to="/chat" variant="primary" className="match-profile-chat-button">
                Mesajlaş
                {unread > 0 && <UnreadPill count={unread} />}
              </FramedButton>
            )}

            {/* Discovery Questions Button */}
            {chatOpen ? (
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
