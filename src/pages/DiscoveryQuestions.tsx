import { useState, useEffect, useCallback, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getQuestions, getMyAnswers, getPartnerAnswers, answerQuestion } from '../api/questions';
import type { DiscoveryQuestion, QuestionAnswer } from '../api/types';
import { FramedButton } from '../components/ui/FramedButton';
import { useCanWrite } from '../hooks/useCanWrite';
import { closeOnBackdropClick, useModalBehavior } from '../hooks/useModalBehavior';
import './DiscoveryQuestions.css';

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
  // Read-only while answers cannot reach the server; cached ones are still shown.
  const canWrite = useCanWrite();

  const fetchData = useCallback(async () => {
    try {
      const [questionsData, myAnswersData, partnerAnswersData] = await Promise.all([
        getQuestions(),
        getMyAnswers(),
        getPartnerAnswers(),
      ]);
      setQuestions(questionsData);
      setMyAnswers(myAnswersData);
      setPartnerAnswers(partnerAnswersData);
    } catch (err) {
      console.error('Veri alınamadı:', err);
      setError('Veriler yüklenemedi. Lütfen tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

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
    setShowModal(true);
  };

  const handleOpenAnswerModal = (question: DiscoveryQuestion) => {
    setModalMode('answer');
    setSelectedQuestion(question);
    setAnswerText('');
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedQuestion(null);
    setAnswerText('');
  };

  const modalRef = useRef<HTMLDivElement>(null);
  const modalTitleId = useId();
  const answerFieldId = useId();
  // Escape/backdrop must not close the dialog while an answer is being sent.
  useModalBehavior(showModal, () => !submitting && handleCloseModal(), modalRef);

  const handleSubmit = async () => {
    if (!selectedQuestion || !answerText.trim()) return;

    setSubmitting(true);
    try {
      await answerQuestion(selectedQuestion.id, answerText.trim());
      handleCloseModal();
      // Refresh data
      setLoading(true);
      await fetchData();
    } catch (err) {
      console.error('Cevap gönderilemedi:', err);
      setError('Cevap gönderilemedi. Lütfen tekrar deneyin.');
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
        <Link to="/match-profile" className="discovery-back-link">
          &lt; Geri
        </Link>
        <div className="discovery-loading">Yükleniyor...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="discovery-container">
        <Link to="/match-profile" className="discovery-back-link">
          &lt; Geri
        </Link>
        <div className="discovery-error">{error}</div>
      </div>
    );
  }

  return (
    <div className="discovery-container">
      <Link to="/match-profile" className="discovery-back-link">
        &lt; Geri
      </Link>

      <div className="discovery-content">
        {/* My Questions Section */}
        <div className="discovery-section">
          <img 
            src="/images/text_seninSorularin.webp" width={2636} height={508} decoding="async" 
            alt="Senin Soruların" 
            className="discovery-section-title"
          />

          {myQuestionsToShow.length === 0 ? (
            <p className="discovery-empty">Henüz soru sormadın</p>
          ) : (
            myQuestionsToShow.map((answer) => {
              const partnerAnswer = partnerAnswers.find((pa) => pa.questionId === answer.questionId);
              const partnerAnswered = partnerAnswer?.answerText !== null && partnerAnswer?.answerText !== undefined;
              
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
            src="/images/text_matchininSorulari.webp" width={2638} height={532} decoding="async" 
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
                      handleOpenAnswerModal(questions.find((q) => q.id === pa.questionId)!)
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
                      <p className="discovery-answer-value">
                        {getMyAnswerForQuestion(pa.questionId)}
                      </p>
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
                <p className="discovery-modal-subtitle">
                  Sormak istediğin soruyu seç ve kendi cevabını yaz
                </p>

                {unansweredQuestions.map((q) => (
                  <button
                    type="button"
                    key={q.id}
                    className={`discovery-question-option ${selectedQuestion?.id === q.id ? 'selected' : ''}`}
                    aria-pressed={selectedQuestion?.id === q.id}
                    onClick={() => setSelectedQuestion(q)}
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

            {(selectedQuestion || modalMode === 'answer') && (
              <div className="discovery-answer-input">
                <label htmlFor={answerFieldId}>Cevabın:</label>
                <textarea
                  id={answerFieldId}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Cevabını buraya yaz..."
                  disabled={submitting}
                />
              </div>
            )}

            <div className="discovery-modal-actions">
              <button
                className="discovery-modal-cancel"
                onClick={handleCloseModal}
                disabled={submitting}
              >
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

