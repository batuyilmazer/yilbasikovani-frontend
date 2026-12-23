import { useState, useEffect, useCallback, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getQuestions, getMyAnswers, getPartnerAnswers, answerQuestion } from '../api/questions';
import { describeApiError, hasErrorCode } from '../api/errorMessages';
import {
  isChoiceQuestion,
  MAX_DISCOVERY_ANSWER_LENGTH,
  type DiscoveryQuestion,
  type QuestionAnswer,
} from '../api/types';
import { FramedButton } from '../components/ui/FramedButton';
import { useCanWrite } from '../hooks/useCanWrite';
import { onLiveEvent } from '../live/liveEvents';
import { useLiveRefresh } from '../live/useLiveRefresh';
import { notifyInBackground } from '../pwa/attention';
import { PUSH_TAGS } from '../api/push';
import { isFeatureOpen } from '../status/phaseConfig';
import { useAppStatus } from '../status/useAppStatus';
import { countPartnerUpdates } from './discoveryUpdates';
import { useLiveConnected } from '../live/liveConnection';
import { closeOnBackdropClick, useModalBehavior } from '../hooks/useModalBehavior';
import './DiscoveryQuestions.css';
import { reportError } from '../utils/reportError';

/** How often the partner's questions and answers are refetched while the page is visible. */
const DISCOVERY_POLL_INTERVAL_MS = 30_000;
/** With the `/live` socket new answers come as events; polling is only a fallback. */
const DISCOVERY_LIVE_POLL_INTERVAL_MS = 5 * 60_000;

function DiscoveryQuestions() {
  const [questions, setQuestions] = useState<DiscoveryQuestion[]>([]);
  const [myAnswers, setMyAnswers] = useState<QuestionAnswer[]>([]);
  const [partnerAnswers, setPartnerAnswers] = useState<QuestionAnswer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'ask' | 'answer'>('ask');
  const [selectedQuestion, setSelectedQuestion] = useState<DiscoveryQuestion | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Shown inside the dialog, so a failed answer does not replace the page.
  const [submitError, setSubmitError] = useState('');
  // Read-only while answers cannot reach the server; cached ones are still shown.
  // Also pauses live refresh: offline, the service worker would only return the cache.
  const canWrite = useCanWrite();

  const { phase, loading: statusLoading } = useAppStatus();
  // See MatchProfile: null until the first status, so the data is not fetched twice on open.
  const phaseKey = statusLoading ? null : (phase ?? 'unknown');
  const questionsOpen = isFeatureOpen('discoveryQuestions', phase);
  // Partner answers seen so far, to tell what is new after a background refresh.
  const partnerAnswersRef = useRef<QuestionAnswer[] | null>(null);

  /**
   * Loads questions and both sides' answers. A `quiet` refresh (polling, resume, push) keeps
   * the page as it is on failure; only the first load shows an error.
   */
  const fetchData = useCallback(async ({ quiet = false }: { quiet?: boolean } = {}) => {
    try {
      const [questionsData, myAnswersData, partnerAnswersData] = await Promise.all([
        getQuestions(),
        getMyAnswers(),
        getPartnerAnswers(),
      ]);
      const previousPartner = partnerAnswersRef.current;
      partnerAnswersRef.current = partnerAnswersData;
      setQuestions(questionsData);
      setMyAnswers(myAnswersData);
      setPartnerAnswers(partnerAnswersData);
      setError('');
      if (previousPartner && countPartnerUpdates(previousPartner, partnerAnswersData) > 0) {
        notifyInBackground({
          title: 'Keşif sorularında yenilik var ❓',
          body: 'Eşleştiğin kişi yeni bir soru sordu ya da cevap verdi.',
          // The backend's push uses the same tag and type, so the two replace each other.
          tag: PUSH_TAGS.discoveryActivity,
          url: '/discovery-questions',
          type: 'discoveryActivity',
        });
      }
    } catch (err) {
      reportError('discovery questions', err);
      if (!quiet)
        setError(
          describeApiError(err, {
            MATCH_NOT_FOUND: 'Bir eşleşmen olmadığı için keşif soruları sana açık değil.',
            PHASE_NOT_OPEN: 'Keşif soruları eşleşmeler açıklandıktan sonra açılır.',
          })
        );
    } finally {
      setLoading(false);
    }
  }, []);

  // Reloaded when the phase changes, e.g. questions open at MATCHED_PHASE.
  useEffect(() => {
    if (phaseKey) void fetchData();
  }, [fetchData, phaseKey]);

  // The partner's answers and admin question changes come as `/live` or push signals; polling
  // (every 30 s, every 5 min while the `/live` socket is up) and resume events cover the rest.
  // Paused while a dialog is open so the lists do not shift under the user.
  const liveConnected = useLiveConnected();
  useLiveRefresh(() => fetchData({ quiet: true }), {
    intervalMs: liveConnected ? DISCOVERY_LIVE_POLL_INTERVAL_MS : DISCOVERY_POLL_INTERVAL_MS,
    events: ['questions'],
    enabled: questionsOpen && canWrite && !showModal,
  });

  // A new partner's answers replace the old one's, also under an open dialog.
  useEffect(() => {
    if (!questionsOpen || !canWrite) return;
    return onLiveEvent('match', () => {
      // Nothing to compare with: another person's answers are not news from this partner.
      partnerAnswersRef.current = null;
      void fetchData({ quiet: true });
    });
  }, [questionsOpen, canWrite, fetchData]);

  // Get questions I haven't answered yet (for asking new questions)
  const myAnsweredQuestionIds = new Set(myAnswers.map((a) => a.questionId));
  const unansweredQuestions = questions.filter((q) => !myAnsweredQuestionIds.has(q.id));

  // Partner's questions that I need to answer (partner answered but I didn't)
  const partnerAskedQuestions = partnerAnswers.filter(
    (pa) => pa.answerText === null && !myAnsweredQuestionIds.has(pa.questionId)
  );

  // Questions where partner asked first (partner answered before me)
  const bothAnsweredByPartner = partnerAnswers.filter((pa) => {
    if (pa.answerText === null) return false;
    const myAnswer = myAnswers.find((ma) => ma.questionId === pa.questionId);
    if (!myAnswer) return false;
    // Partner asked first if their answer was created before mine
    return new Date(pa.createdAt) < new Date(myAnswer.createdAt);
  });

  // My questions: questions I answered first (I asked) or partner hasn't answered yet
  const myQuestionsToShow = myAnswers.filter((ma) => {
    const partnerAnswer = partnerAnswers.find((pa) => pa.questionId === ma.questionId);
    // Show if partner hasn't answered OR if I answered first
    if (!partnerAnswer || partnerAnswer.answerText === null) return true;
    return new Date(ma.createdAt) <= new Date(partnerAnswer.createdAt);
  });

  const handleOpenAskModal = () => {
    setModalMode('ask');
    setSelectedQuestion(null);
    setAnswerText('');
    setSubmitError('');
    setShowModal(true);
  };

  const handleOpenAnswerModal = (question: DiscoveryQuestion) => {
    setModalMode('answer');
    setSelectedQuestion(question);
    setAnswerText('');
    setSubmitError('');
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedQuestion(null);
    setAnswerText('');
    setSubmitError('');
  };

  const handleSelectQuestion = (question: DiscoveryQuestion) => {
    if (question.id !== selectedQuestion?.id) setAnswerText('');
    setSelectedQuestion(question);
    setSubmitError('');
  };

  const modalRef = useRef<HTMLDivElement>(null);
  const modalTitleId = useId();
  const answerFieldId = useId();
  // Escape/backdrop must not close the dialog while an answer is being sent.
  useModalBehavior(showModal, () => !submitting && handleCloseModal(), modalRef);

  const handleSubmit = async () => {
    if (!selectedQuestion || !answerText.trim()) return;

    setSubmitting(true);
    setSubmitError('');
    try {
      await answerQuestion(selectedQuestion.id, answerText.trim());
      handleCloseModal();
      // Refresh in place, without the full-page loader
      await fetchData({ quiet: true });
    } catch (err) {
      reportError('discovery answer', err);
      if (hasErrorCode(err, 'ANSWER_ALREADY_EXISTS')) {
        // Answered from another tab or device: show the saved answer.
        handleCloseModal();
        await fetchData({ quiet: true });
        return;
      }
      setSubmitError(
        describeApiError(err, {
          VALIDATION_ERROR: `Cevabın boş olamaz ve en fazla ${MAX_DISCOVERY_ANSWER_LENGTH} karakter olabilir.`,
          PHASE_NOT_OPEN: 'Keşif soruları şu anda kapalı, cevabın gönderilemedi.',
        })
      );
      // The question may have been removed: reload the list behind the dialog.
      if (hasErrorCode(err, 'QUESTION_NOT_FOUND')) void fetchData({ quiet: true });
    } finally {
      setSubmitting(false);
    }
  };

  const getQuestionText = (questionId: string): string => {
    const question = questions.find((q) => q.id === questionId);
    return question?.text || 'Soru bulunamadı';
  };

  const getMyAnswerForQuestion = (questionId: string): string | null => {
    const answer = myAnswers.find((a) => a.questionId === questionId);
    return answer?.answerText || null;
  };

  if (loading) {
    return (
      <div className="discovery-container">
        <Link to="/match" className="discovery-back-link">
          &lt; Geri
        </Link>
        <div className="discovery-loading">Yükleniyor...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="discovery-container">
        <Link to="/match" className="discovery-back-link">
          &lt; Geri
        </Link>
        <div className="discovery-error">{error}</div>
      </div>
    );
  }

  return (
    <div className="discovery-container">
      <Link to="/match" className="discovery-back-link">
        &lt; Geri
      </Link>

      <div className="discovery-content">
        {/* My Questions Section */}
        <div className="discovery-section">
          <img
            src="/images/text_seninSorularin.webp"
            width={2636}
            height={508}
            decoding="async"
            alt="Senin Soruların"
            className="discovery-section-title"
          />

          {myQuestionsToShow.length === 0 ? (
            <p className="discovery-empty">Henüz soru sormadın</p>
          ) : (
            myQuestionsToShow.map((answer) => {
              const partnerAnswer = partnerAnswers.find((pa) => pa.questionId === answer.questionId);
              const partnerAnswered =
                partnerAnswer?.answerText !== null && partnerAnswer?.answerText !== undefined;

              return (
                <div key={answer.id} className="discovery-question-item">
                  <p className="discovery-question-text">{answer.question.text}</p>

                  {partnerAnswered ? (
                    <div className="discovery-both-answers">
                      <div className="discovery-your-answer">
                        <span className="discovery-answer-label">Senin Cevabın:</span>
                        <p className="discovery-answer-value">{answer.answerText}</p>
                      </div>
                      <div className="discovery-their-answer">
                        <span className="discovery-answer-label">Onun Cevabı:</span>
                        <p className="discovery-answer-value">{partnerAnswer?.answerText}</p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="discovery-answer-text">{answer.answerText}</p>
                      <p className="discovery-pending">Cevap bekleniyor...</p>
                    </>
                  )}
                </div>
              );
            })
          )}

          {unansweredQuestions.length > 0 && canWrite && (
            <FramedButton onClick={handleOpenAskModal} variant="secondary">
              + Yeni Soru Sor
            </FramedButton>
          )}
        </div>

        <div className="discovery-divider" />

        {/* Partner's Questions Section */}
        <div className="discovery-section">
          <img
            src="/images/text_matchininSorulari.webp"
            width={2638}
            height={532}
            decoding="async"
            alt="Karşı Tarafın Soruları"
            className="discovery-section-title"
          />

          {partnerAskedQuestions.length === 0 && bothAnsweredByPartner.length === 0 ? (
            <p className="discovery-empty">Henüz soru gelmedi</p>
          ) : (
            <>
              {/* Questions I need to answer */}
              {partnerAskedQuestions.map((pa) => (
                <div key={pa.id} className="discovery-question-item">
                  <p className="discovery-question-text">{pa.question.text}</p>
                  <p className="discovery-pending">Karşı taraf soru sordu!</p>
                  <button
                    className="discovery-answer-btn"
                    disabled={!canWrite}
                    onClick={() =>
                      handleOpenAnswerModal(questions.find((q) => q.id === pa.questionId) ?? pa.question)
                    }
                  >
                    Cevapla
                  </button>
                </div>
              ))}

              {/* Questions partner asked first and both answered - show both answers */}
              {bothAnsweredByPartner.map((pa) => (
                <div key={pa.id} className="discovery-question-item">
                  <p className="discovery-question-text">{getQuestionText(pa.questionId)}</p>
                  <div className="discovery-both-answers">
                    <div className="discovery-their-answer">
                      <span className="discovery-answer-label">Onun Cevabı:</span>
                      <p className="discovery-answer-value">{pa.answerText}</p>
                    </div>
                    <div className="discovery-your-answer">
                      <span className="discovery-answer-label">Senin Cevabın:</span>
                      <p className="discovery-answer-value">{getMyAnswerForQuestion(pa.questionId)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div
          className="discovery-modal-overlay"
          role="presentation"
          onClick={closeOnBackdropClick(() => !submitting && handleCloseModal())}
        >
          <div
            ref={modalRef}
            className="discovery-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={modalTitleId}
            tabIndex={-1}
          >
            <h3 id={modalTitleId} className="discovery-modal-title">
              {modalMode === 'ask' ? 'Soru Seç ve Cevapla' : 'Soruyu Cevapla'}
            </h3>

            {modalMode === 'ask' && (
              <>
                <p className="discovery-modal-subtitle">Sormak istediğin soruyu seç ve kendi cevabını yaz</p>

                {unansweredQuestions.map((q) => (
                  <button
                    type="button"
                    key={q.id}
                    className={`discovery-question-option ${selectedQuestion?.id === q.id ? 'selected' : ''}`}
                    aria-pressed={selectedQuestion?.id === q.id}
                    onClick={() => handleSelectQuestion(q)}
                  >
                    <span className="discovery-question-option__text">{q.text}</span>
                  </button>
                ))}
              </>
            )}

            {modalMode === 'answer' && selectedQuestion && (
              <div className="discovery-question-option selected">
                <p>{selectedQuestion.text}</p>
              </div>
            )}

            {selectedQuestion && isChoiceQuestion(selectedQuestion) && (
              <div className="discovery-answer-input">
                <span id={answerFieldId}>Cevabın:</span>
                <div className="discovery-choice-options" role="radiogroup" aria-labelledby={answerFieldId}>
                  {selectedQuestion.options!.map((option) => (
                    <button
                      type="button"
                      key={option}
                      role="radio"
                      aria-checked={answerText === option}
                      className={`discovery-choice-option ${answerText === option ? 'selected' : ''}`}
                      onClick={() => setAnswerText(option)}
                      disabled={submitting}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {selectedQuestion && !isChoiceQuestion(selectedQuestion) && (
              <div className="discovery-answer-input">
                <label htmlFor={answerFieldId}>Cevabın:</label>
                <textarea
                  id={answerFieldId}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Cevabını buraya yaz..."
                  maxLength={MAX_DISCOVERY_ANSWER_LENGTH}
                  disabled={submitting}
                />
              </div>
            )}

            {submitError && (
              <p className="discovery-modal-error" role="alert">
                {submitError}
              </p>
            )}

            <div className="discovery-modal-actions">
              <button className="discovery-modal-cancel" onClick={handleCloseModal} disabled={submitting}>
                İptal
              </button>
              <button
                className="discovery-modal-submit"
                onClick={handleSubmit}
                disabled={!selectedQuestion || !answerText.trim() || submitting || !canWrite}
              >
                {submitting ? 'Gönderiliyor...' : 'Gönder'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DiscoveryQuestions;
