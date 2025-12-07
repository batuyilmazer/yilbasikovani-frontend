import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ApiException } from '../../api/apiFetch';
import { type Department, type Gender } from '../../api/types';
import PersonalInfoStep from './steps/PersonalInfoStep';
import CredentialsStep from './steps/CredentialsStep';
import QuestionStep from './steps/QuestionStep';
import MultiSelectStep from './steps/MultiSelectStep';
import './Register.css';

// 10 single-choice questions (questions 2-11)
// Options can be:
// - A string: ['Option 1', 'Option 2'] (text only)
// - An object: [{ text: 'Option 1', image: '/images/option1.jpg' }] (text + image)
// - An object: [{ image: '/images/option1.jpg' }] (image only, no text)
const QUESTIONS = [
  {
    id: 2,
    text: 'Akşam arkadaşlarınla dışarı çıkıyorsun. Nereye gidersiniz?',
    options: ['Kadıköy', 'Üsküdar', 'Taksim/Cihangir', 'Maçka/Nişantaşı'],
  },
  {
    id: 3,
    text: 'Bir sosyal medya seçsen?',
    options: ['Instagram', 'Twitter', 'TikTok', 'Reddit','Linkedin'],
  },
  {
    id: 4,
    text: 'Olmazsa olmaz ulaşım aracın',
    options: ['M2', 'M4', 'Vapur', 'Metrobüs', 'Marmaray','Otobüs'],
  },
  {
    id: 5,
    text: 'Okul çıkışı arkadaşlarınla dışardasın ne içersin?',
    options: ['Kahve', 'Bira', 'Soda', 'Çay'],
  },
  {
    id: 6,
    text: 'Okuldasın ve açsın.',
    options: ['Med Makarna', 'Küçük Ev Izgara Köfte', 'Big Slice Pizza', 'Med Börek','Yemekhane'],
  },
  {
    id: 7,
    text: 'Hangi manifest kızısın?',
    options: ['Zoktay', 'Hilal', 'Sueda', 'Mina', 'Esin', 'Lidya'],
  },
  {
    id: 8,
    text: 'Favori fatih terimin?',
    options: [
      { image: '/images/fatihTerim/1.png' },
      { image: '/images/fatihTerim/2.png' },
      { image: '/images/fatihTerim/3.png' },
      { image: '/images/fatihTerim/4.png' },
      { image: '/images/fatihTerim/5.png' },
      { image: '/images/fatihTerim/6.png' },
    ],
  },
  {
    id: 9,
    text: 'İstanbul\'a misafirin geldi. Hangisine götürürsün',
    options: ['Fakülte Teras', 'Moda Sahil', 'İTÜ Ayazağa', 'Noh Merdivenler', 'Karaköy Faruk Güllüoğlu'],
  },
  {
    id: 10,
    text: 'Ayazağada iki saat boşluğun var. Nerede takılırsın?',
    options: ['MED', 'Kovan', 'SAL', 'Fanfan','Big Slice','Küçük Ev'],
  },
  {
    id: 11,
    text: 'Med\'deki Eslab kapanıyor. Yerine hangisi açılsın?',
    options: ['McDonald\'s', 'Harman', 'Bol Soslu Hatay Dürümcü', 'Ocakbaşı', 'Sushico'],
  },
];

// Total questions: 10 single-choice (multi-select is separate)
const TOTAL_QUESTIONS = QUESTIONS.length;

// Step constants
const STEP_CREDENTIALS = 0;
const STEP_PERSONAL_INFO = 1;
const STEP_MULTI_SELECT = 2; // Hobbies (multi-select)
const STEP_QUESTIONS_START = 3; // Single-choice questions start here
const STEP_QUESTIONS_END = STEP_QUESTIONS_START + QUESTIONS.length - 1;

// DEBUG: Set to true to log matchSignature to console
const DEBUG_MATCH_SIGNATURE = false;

// Sort selected options alphabetically (case-sensitive: uppercase before lowercase)
const sortCaseSensitiveAlphabetically = (options: string[]): string[] => {
  return [...options].sort((a, b) => {
    // JavaScript's default string comparison is case-sensitive
    // and sorts by char code (A-Z: 65-90, a-z: 97-122)
    return a.localeCompare(b);
  });
};

// Generate 15-character matchSignature (dynamic based on question/option counts)
// Format: [multi-select chars] + [single-choice chars] + [zeros filler] = 15 total
const generateMatchSignature = (
  multiSelectAnswers: string[],
  singleChoiceAnswers: number[]
): string => {
  // Sort multi-select answers alphabetically (case-sensitive)
  const sortedMultiSelect = sortCaseSensitiveAlphabetically(multiSelectAnswers);
  const multiSelectPart = sortedMultiSelect.join('');

  // Convert single-choice answers to string
  const singleChoicePart = singleChoiceAnswers.map((a) => String(a)).join('');

  // Calculate filler length to ensure total is exactly 15 characters
  const totalLength = multiSelectPart.length + singleChoicePart.length;
  const fillerLength = 15 - totalLength;

  if (fillerLength < 0) {
    // This should never happen if validation is correct, but handle it gracefully
    console.error('⚠️ Match signature exceeds 15 characters:', {
      multiSelectPart,
      singleChoicePart,
      totalLength,
    });
    // Truncate if necessary (shouldn't happen in normal flow)
    const truncated = (multiSelectPart + singleChoicePart).slice(0, 15);
    return truncated;
  }

  // Fill remaining characters with zeros
  const suffix = '0'.repeat(fillerLength);

  const signature = multiSelectPart + singleChoicePart + suffix; // Total: 15 characters

  if (DEBUG_MATCH_SIGNATURE) {
    console.log('🎯 [DEBUG] matchSignature:', signature);
    console.log('🎯 [DEBUG] multiSelectAnswers:', multiSelectAnswers);
    console.log('🎯 [DEBUG] sortedMultiSelect:', sortedMultiSelect);
    console.log('🎯 [DEBUG] singleChoiceAnswers:', singleChoiceAnswers);
    console.log('🎯 [DEBUG] Length breakdown:', {
      multiSelectPart: multiSelectPart.length,
      singleChoicePart: singleChoicePart.length,
      fillerLength,
      total: signature.length,
    });
  }

  return signature;
};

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

  // Parse fullName into firstName and lastName
  const parseFullName = (name: string): { firstName: string; lastName: string } => {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) {
      return { firstName: parts[0], lastName: '' };
    }
    const lastName = parts.pop() || '';
    const firstName = parts.join(' ');
    return { firstName, lastName };
  };

  // Multi-select question state (first question)
  const [multiSelectAnswers, setMultiSelectAnswers] = useState<string[]>([]);

  // Single-choice question answers state (questions 2-11)
  const [questionAnswers, setQuestionAnswers] = useState<number[]>(Array(10).fill(0));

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
      navigate('/', { replace: true });
      return;
    } catch (loginErr) {
      // Login failed - check if it's invalid credentials (account might not exist or wrong password)
      if (loginErr instanceof ApiException && loginErr.code === 'INVALID_CREDENTIALS') {
        // Account might not exist or password is wrong
        // Continue with registration flow - if account exists, we'll catch it at submit
        setStep(STEP_PERSONAL_INFO);
      } else {
        // Other errors - show error and don't proceed
        if (loginErr instanceof ApiException) {
          setError(loginErr.message);
          setErrorSubMessage('');
        } else {
          setError('Bir hata oluştu. Lütfen tekrar deneyin.');
          setErrorSubMessage('');
        }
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
      } else if (prev.length < 5) {
        return [...prev, option];
      }
      return prev;
    });
  };

  // Handle next from multi-select step
  const handleMultiSelectNext = () => {
    setError('');
    setErrorSubMessage('');
    if (multiSelectAnswers.length !== 5) {
      setError('Lütfen tam olarak 5 seçenek seçin.');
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
  const handleQuestionNext = async () => {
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

    // If last question, submit the form
    if (step === STEP_QUESTIONS_END) {
      await handleSubmit();
    } else {
      setStep(step + 1);
    }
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
    // Generate matchSignature from answers
    const matchSignature = generateMatchSignature(multiSelectAnswers, questionAnswers);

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
        matchSignature,
      });
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiException) {
        if (err.code === 'EMAIL_IN_USE' || err.message.includes('EMAIL_IN_USE')) {
          setError('Bu eposta zaten kullanılıyor');
          setErrorSubMessage('Eğer daha önce kayıt olmadıysanız 30 dakika sonra tekrar deneyin, sorun düzelecektir.');
        } else if (err.code === 'VALIDATION_ERROR' && err.details) {
          const messages = err.details.map((d) => d.message).join(' ');
          setError(messages);
          setErrorSubMessage('');
        } else if (err.code === 'FORBIDDEN') {
          setError('Kayıtlar şu anda kapalı.');
          setErrorSubMessage('');
        } else {
          setError(err.message);
          setErrorSubMessage('');
        }
      } else {
        setError('Bir hata oluştu. Lütfen tekrar deneyin.');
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
        <button
          type="button"
          className="register-top-back-btn"
          onClick={() => navigate('/')}
        >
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
          totalQuestions={TOTAL_QUESTIONS}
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
          isLastQuestion={step === STEP_QUESTIONS_END}
          isSubmitting={isSubmitting}
          error={error}
          errorSubMessage={errorSubMessage}
        />
      )}
    </div>
  );
};

export default Register;
