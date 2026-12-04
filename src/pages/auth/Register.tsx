import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/useAuth';
import { describeApiError, hasErrorCode } from '../../api/errorMessages';
import { type Department, type Gender } from '../../api/types';
import PersonalInfoStep from './steps/PersonalInfoStep';
import CredentialsStep from './steps/CredentialsStep';
import QuestionStep from './steps/QuestionStep';
import MultiSelectStep from './steps/MultiSelectStep';
import GiftAvoidanceStep from './steps/GiftAvoidanceStep';
import { buildRegistrationAnswers, parseFullName, registrationAnswersProblem } from './registration';
import { HOBBY_MAX, HOBBY_MIN, QUESTIONS } from './registrationQuestions';
import './Register.css';

// Numbered after the hobby question: 10 single-choice questions + the optional free-text one.
const TOTAL_QUESTIONS = QUESTIONS.length + 1;

// Step constants
const STEP_CREDENTIALS = 0;
const STEP_PERSONAL_INFO = 1;
const STEP_MULTI_SELECT = 2; // Hobbies (multi-select)
const STEP_QUESTIONS_START = 3; // Single-choice questions start here
const STEP_QUESTIONS_END = STEP_QUESTIONS_START + QUESTIONS.length - 1;
const STEP_GIFT_AVOIDANCE = STEP_QUESTIONS_END + 1; // Question 12, then the account is created

const Register = () => {
  // Step state
  const [step, setStep] = useState(0);

  // Personal info state
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<Gender | ''>('');
  const [department, setDepartment] = useState<Department | ''>('');

  // Credentials state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [kvkkAccepted, setKvkkAccepted] = useState(false);

  // Multi-select question state (first question)
  const [multiSelectAnswers, setMultiSelectAnswers] = useState<string[]>([]);

  // Single-choice question answers state (questions 2-11)
  const [questionAnswers, setQuestionAnswers] = useState<number[]>(() =>
    Array<number>(QUESTIONS.length).fill(0)
  );

  // Question 12 (optional free text)
  const [giftAvoidance, setGiftAvoidance] = useState('');

  // UI state
  const [error, setError] = useState('');
  const [errorSubMessage, setErrorSubMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, login } = useAuth();
  const navigate = useNavigate();

  const validateEmail = (emailValue: string): boolean => {
    return emailValue.endsWith('@itu.edu.tr');
  };

  const validatePassword = (passwordValue: string): boolean => {
    return passwordValue.length >= 8;
  };

  // Validate personal info (step 0)
  const validatePersonalInfo = (): boolean => {
    const { firstName, lastName } = parseFullName(fullName);
    if (firstName.length < 2) {
      setError('İsmini & Soyismini doğru yazdığından emin ol.');
      setErrorSubMessage('');
      return false;
    }
    if (lastName.length < 2) {
      setError('İsmini & Soyismini doğru yazdığından emin ol.');
      setErrorSubMessage('');
      return false;
    }
    if (!gender) {
      setError('Lütfen cinsiyetinizi seçin.');
      setErrorSubMessage('');
      return false;
    }
    if (!department) {
      setError('Lütfen bölümünüzü seçin.');
      setErrorSubMessage('');
      return false;
    }
    return true;
  };

  // Validate credentials (step 1)
  const validateCredentials = (): boolean => {
    if (!validateEmail(email)) {
      setError('E-posta adresi @itu.edu.tr ile bitmelidir.');
      setErrorSubMessage('');
      return false;
    }
    if (!validatePassword(password)) {
      setError('Şifre en az 8 karakter olmalıdır.');
      setErrorSubMessage('');
      return false;
    }
    if (!kvkkAccepted) {
      setError('KVKK metnini kabul etmelisiniz.');
      setErrorSubMessage('');
      return false;
    }
    return true;
  };

  // Handle next from credentials step
  const handleCredentialsNext = async () => {
    setError('');
    setErrorSubMessage('');
    if (!validateCredentials()) {
      return;
    }

    // Try to login first - if account exists with correct credentials, login directly
    setIsSubmitting(true);
    try {
      await login({ email, password });
      // Login successful - redirect to home
      void navigate('/', { replace: true });
      return;
    } catch (loginErr) {
      // Login failed - check if it's invalid credentials (account might not exist or wrong password)
      if (hasErrorCode(loginErr, 'INVALID_CREDENTIALS')) {
        // Account might not exist or password is wrong
        // Continue with registration flow - if account exists, we'll catch it at submit
        setStep(STEP_PERSONAL_INFO);
      } else {
        // Other errors - show error and don't proceed
        setError(describeApiError(loginErr));
        setErrorSubMessage('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle next from personal info step
  const handlePersonalInfoNext = () => {
    setError('');
    setErrorSubMessage('');
    if (validatePersonalInfo()) {
      setStep(STEP_MULTI_SELECT);
    }
  };

  // Handle back from personal info step
  const handlePersonalInfoBack = () => {
    setError('');
    setErrorSubMessage('');
    setStep(STEP_CREDENTIALS);
  };

  // Handle toggle for multi-select question
  const handleMultiSelectToggle = (option: string) => {
    setMultiSelectAnswers((prev) => {
      if (prev.includes(option)) {
        return prev.filter((o) => o !== option);
      } else if (prev.length < HOBBY_MAX) {
        return [...prev, option];
      }
      return prev;
    });
  };

  // Handle next from multi-select step
  const handleMultiSelectNext = () => {
    setError('');
    setErrorSubMessage('');
    if (multiSelectAnswers.length < HOBBY_MIN || multiSelectAnswers.length > HOBBY_MAX) {
      setError(`Lütfen en az ${HOBBY_MIN}, en fazla ${HOBBY_MAX} hobi seç.`);
      setErrorSubMessage('');
      return;
    }
    setStep(STEP_QUESTIONS_START);
  };

  // Handle back from multi-select step
  const handleMultiSelectBack = () => {
    setError('');
    setErrorSubMessage('');
    setStep(STEP_PERSONAL_INFO);
  };

  // Handle option select for single-choice questions
  const handleOptionSelect = (optionValue: number) => {
    const questionIndex = step - STEP_QUESTIONS_START;
    const newAnswers = [...questionAnswers];
    newAnswers[questionIndex] = optionValue;
    setQuestionAnswers(newAnswers);
  };

  // Handle next from question step
  const handleQuestionNext = () => {
    setError('');
    setErrorSubMessage('');
    const questionIndex = step - STEP_QUESTIONS_START;
    const currentQuestion = QUESTIONS[questionIndex];
    const maxOptions = currentQuestion?.options?.length || 0;

    // Validate current question is answered
    if (questionAnswers[questionIndex] < 1 || questionAnswers[questionIndex] > maxOptions) {
      setError('Lütfen bir seçenek seçin.');
      setErrorSubMessage('');
      return;
    }

    setStep(step + 1);
  };

  const handleGiftAvoidanceBack = () => {
    setError('');
    setErrorSubMessage('');
    setStep(STEP_QUESTIONS_END);
  };

  // Handle back from question step
  const handleQuestionBack = () => {
    setError('');
    setErrorSubMessage('');
    if (step === STEP_QUESTIONS_START) {
      setStep(STEP_MULTI_SELECT);
    } else {
      setStep(step - 1);
    }
  };

  // Handle form submission
  const handleSubmit = async () => {
    setError('');
    setErrorSubMessage('');
    const answers = buildRegistrationAnswers(multiSelectAnswers, questionAnswers, giftAvoidance);
    // Same rules as the backend; normally unreachable because every step checks its own answer.
    const problem = registrationAnswersProblem(answers);
    if (problem) {
      setError(problem);
      return;
    }

    // Parse fullName into firstName and lastName
    const { firstName, lastName } = parseFullName(fullName);

    setIsSubmitting(true);

    try {
      await register({
        email,
        password,
        firstName,
        lastName,
        gender: gender as Gender,
        department: department as Department,
        ...answers,
      });
      // Last step: the account stays out of the draw until the address is verified.
      void navigate('/verify-pending', { replace: true });
    } catch (err) {
      if (hasErrorCode(err, 'EMAIL_IN_USE')) {
        setError('Bu e-posta adresiyle zaten bir hesap var.');
        setErrorSubMessage(
          'Daha önce kayıt olup e-postanı doğrulamadıysan, doğrulanmayan kayıtlar 30 dakika içinde silinir; sonra tekrar deneyebilirsin. Hesabın varsa giriş yap.'
        );
      } else {
        setError(
          describeApiError(err, {
            PHASE_NOT_OPEN: 'Kayıtlar şu anda kapalı.',
            VALIDATION_ERROR:
              'Kayıt bilgilerin doğrulanamadı. Sayfayı yenileyip tekrar dene; sorun sürerse organizatörlere haber ver.',
          })
        );
        setErrorSubMessage('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="register-container">
      {/* Top-left back button - only show on first step */}
      {step === STEP_CREDENTIALS && (
        <button type="button" className="register-top-back-btn" onClick={() => navigate('/')}>
          &lt; Geri
        </button>
      )}

      {/* Step 0: Credentials */}
      {step === STEP_CREDENTIALS && (
        <CredentialsStep
          email={email}
          setEmail={setEmail}
          password={password}
          setPassword={setPassword}
          kvkkAccepted={kvkkAccepted}
          setKvkkAccepted={setKvkkAccepted}
          error={error}
          isSubmitting={isSubmitting}
          onNext={handleCredentialsNext}
        />
      )}

      {/* Step 1: Personal Info */}
      {step === STEP_PERSONAL_INFO && (
        <PersonalInfoStep
          fullName={fullName}
          setFullName={setFullName}
          gender={gender}
          setGender={setGender}
          department={department}
          setDepartment={setDepartment}
          error={error}
          isSubmitting={isSubmitting}
          onNext={handlePersonalInfoNext}
          onBack={handlePersonalInfoBack}
        />
      )}

      {/* Step 2: Multi-Select Question (First Question) */}
      {step === STEP_MULTI_SELECT && (
        <MultiSelectStep
          selectedOptions={multiSelectAnswers}
          onToggle={handleMultiSelectToggle}
          onNext={handleMultiSelectNext}
          onBack={handleMultiSelectBack}
          isSubmitting={isSubmitting}
          error={error}
        />
      )}

      {/* Steps 3-12: Single-Choice Questions */}
      {step >= STEP_QUESTIONS_START && step <= STEP_QUESTIONS_END && (
        <QuestionStep
          question={QUESTIONS[step - STEP_QUESTIONS_START]}
          questionIndex={step - STEP_QUESTIONS_START}
          totalQuestions={TOTAL_QUESTIONS}
          selectedOption={questionAnswers[step - STEP_QUESTIONS_START]}
          onSelect={handleOptionSelect}
          onNext={handleQuestionNext}
          onBack={handleQuestionBack}
          isSubmitting={isSubmitting}
          error={error}
        />
      )}

      {/* Step 13: Question 12 (optional free text), then the account is created */}
      {step === STEP_GIFT_AVOIDANCE && (
        <GiftAvoidanceStep
          value={giftAvoidance}
          onChange={setGiftAvoidance}
          questionIndex={TOTAL_QUESTIONS - 1}
          totalQuestions={TOTAL_QUESTIONS}
          onSubmit={handleSubmit}
          onBack={handleGiftAvoidanceBack}
          isSubmitting={isSubmitting}
          error={error}
          errorSubMessage={errorSubMessage}
        />
      )}
    </div>
  );
};

export default Register;
