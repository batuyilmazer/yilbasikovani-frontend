import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ApiException } from '../../api/apiFetch';
import { type Department } from '../../api/types';
import PersonalInfoStep from './steps/PersonalInfoStep';
import QuestionStep from './steps/QuestionStep';
import './Register.css';

// Placeholder questions for matchSignature generation
const QUESTIONS = [
  {
    id: 1,
    text: 'Soru 1: Tercihiniz nedir?',
    options: ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'],
  },
  {
    id: 2,
    text: 'Soru 2: Tercihiniz nedir?',
    options: ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'],
  },
  {
    id: 3,
    text: 'Soru 3: Tercihiniz nedir?',
    options: ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'],
  },
  {
    id: 4,
    text: 'Soru 4: Tercihiniz nedir?',
    options: ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'],
  },
  {
    id: 5,
    text: 'Soru 5: Tercihiniz nedir?',
    options: ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'],
  },
  {
    id: 6,
    text: 'Soru 6: Tercihiniz nedir?',
    options: ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'],
  },
  {
    id: 7,
    text: 'Soru 7: Tercihiniz nedir?',
    options: ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'],
  },
  {
    id: 8,
    text: 'Soru 8: Tercihiniz nedir?',
    options: ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'],
  },
  {
    id: 9,
    text: 'Soru 9: Tercihiniz nedir?',
    options: ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'],
  },
  {
    id: 10,
    text: 'Soru 10: Tercihiniz nedir?',
    options: ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'],
  },
  {
    id: 11,
    text: 'Soru 11: Tercihiniz nedir?',
    options: ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'],
  },
];

// DEBUG: Set to true to log matchSignature to console
const DEBUG_MATCH_SIGNATURE = false;

// Generate 20-character matchSignature from question answers
const generateMatchSignature = (answers: number[]): string => {
  // First 11 chars: answers (1-4)
  const prefix = answers.map((a) => String(a)).join('');
  // Last 9 chars: zeros (filler)
  const suffix = '0'.repeat(9);
  const signature = prefix + suffix; // Total: 20 characters

  if (DEBUG_MATCH_SIGNATURE) {
    console.log('🎯 [DEBUG] matchSignature:', signature);
    console.log('🎯 [DEBUG] answers:', answers);
  }

  return signature;
};

const Register = () => {
  // Step state: 0 = personal info, 1-11 = questions
  const [step, setStep] = useState(0);

  // Personal info state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [department, setDepartment] = useState<Department | ''>('');

  // Question answers state
  const [questionAnswers, setQuestionAnswers] = useState<number[]>(Array(11).fill(0));

  // UI state
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const validateEmail = (emailValue: string): boolean => {
    return emailValue.endsWith('@itu.edu.tr');
  };

  const validatePassword = (passwordValue: string): boolean => {
    return passwordValue.length >= 8;
  };

  // Validate personal info (step 0)
  const validatePersonalInfo = (): boolean => {
    if (firstName.trim().length < 2) {
      setError('İsim en az 2 karakter olmalıdır.');
      return false;
    }
    if (lastName.trim().length < 2) {
      setError('Soyisim en az 2 karakter olmalıdır.');
      return false;
    }
    if (!validateEmail(email)) {
      setError('E-posta adresi @itu.edu.tr ile bitmelidir.');
      return false;
    }
    if (!validatePassword(password)) {
      setError('Şifre en az 8 karakter olmalıdır.');
      return false;
    }
    if (password !== confirmPassword) {
      setError('Şifreler eşleşmiyor!');
      return false;
    }
    if (!department) {
      setError('Lütfen bölümünüzü seçin.');
      return false;
    }
    return true;
  };

  // Handle next from personal info step
  const handlePersonalInfoNext = () => {
    setError('');
    if (validatePersonalInfo()) {
      setStep(1);
    }
  };

  // Handle option select for questions
  const handleOptionSelect = (optionValue: number) => {
    const questionIndex = step - 1;
    const newAnswers = [...questionAnswers];
    newAnswers[questionIndex] = optionValue;
    setQuestionAnswers(newAnswers);
  };

  // Handle next from question step
  const handleQuestionNext = async () => {
    setError('');
    const questionIndex = step - 1;

    // Validate current question is answered
    if (questionAnswers[questionIndex] < 1 || questionAnswers[questionIndex] > 4) {
      setError('Lütfen bir seçenek seçin.');
      return;
    }

    // If last question, submit the form
    if (step === QUESTIONS.length) {
      await handleSubmit();
    } else {
      setStep(step + 1);
    }
  };

  // Handle back from question step
  const handleQuestionBack = () => {
    setError('');
    setStep(step - 1);
  };

  // Handle form submission
  const handleSubmit = async () => {
    // Generate matchSignature from answers
    const matchSignature = generateMatchSignature(questionAnswers);

    setIsSubmitting(true);

    try {
      await register({
        email,
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        department: department as Department,
        matchSignature,
      });
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiException) {
        if (err.code === 'EMAIL_IN_USE') {
          setError('Bu e-posta adresi zaten kullanılıyor.');
        } else if (err.code === 'VALIDATION_ERROR' && err.details) {
          const messages = err.details.map((d) => d.message).join(' ');
          setError(messages);
        } else if (err.code === 'FORBIDDEN') {
          setError('Kayıtlar şu anda kapalı.');
        } else {
          setError(err.message);
        }
      } else {
        setError('Bir hata oluştu. Lütfen tekrar deneyin.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="register-container">
      {/* Step 0: Personal Info */}
      {step === 0 && (
        <PersonalInfoStep
          firstName={firstName}
          setFirstName={setFirstName}
          lastName={lastName}
          setLastName={setLastName}
          email={email}
          setEmail={setEmail}
          department={department}
          setDepartment={setDepartment}
          password={password}
          setPassword={setPassword}
          confirmPassword={confirmPassword}
          setConfirmPassword={setConfirmPassword}
          error={error}
          isSubmitting={isSubmitting}
          onNext={handlePersonalInfoNext}
        />
      )}

      {/* Steps 1-11: Questions */}
      {step >= 1 && step <= QUESTIONS.length && (
        <QuestionStep
          question={QUESTIONS[step - 1]}
          questionIndex={step - 1}
          totalQuestions={QUESTIONS.length}
          selectedOption={questionAnswers[step - 1]}
          onSelect={handleOptionSelect}
          onNext={handleQuestionNext}
          onBack={handleQuestionBack}
          isLastQuestion={step === QUESTIONS.length}
          isSubmitting={isSubmitting}
          error={error}
        />
      )}
    </div>
  );
};

export default Register;
