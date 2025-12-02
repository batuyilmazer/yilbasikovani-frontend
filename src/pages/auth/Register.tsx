import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ApiException } from '../../api/apiFetch';
import { DEPARTMENT_LABELS, type Department } from '../../api/types';

const DEPARTMENTS = Object.entries(DEPARTMENT_LABELS) as [Department, string][];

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
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [department, setDepartment] = useState<Department | ''>('');
  const [questionAnswers, setQuestionAnswers] = useState<number[]>(Array(11).fill(0));
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const validateEmail = (email: string): boolean => {
    return email.endsWith('@itu.edu.tr');
  };

  const validatePassword = (password: string): boolean => {
    return password.length >= 8;
  };

  const handleOptionSelect = (questionIndex: number, optionValue: number) => {
    const newAnswers = [...questionAnswers];
    newAnswers[questionIndex] = optionValue;
    setQuestionAnswers(newAnswers);
  };

  // Count answered questions for progress indicator
  const answeredCount = questionAnswers.filter((a) => a >= 1 && a <= 4).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validate first name
    if (firstName.trim().length < 2) {
      setError('İsim en az 2 karakter olmalıdır.');
      return;
    }

    // Validate last name
    if (lastName.trim().length < 2) {
      setError('Soyisim en az 2 karakter olmalıdır.');
      return;
    }

    // Validate email
    if (!validateEmail(email)) {
      setError('E-posta adresi @itu.edu.tr ile bitmelidir.');
      return;
    }

    // Validate password
    if (!validatePassword(password)) {
      setError('Şifre en az 8 karakter olmalıdır.');
      return;
    }

    // Validate password confirmation
    if (password !== confirmPassword) {
      setError('Şifreler eşleşmiyor!');
      return;
    }

    // Validate department
    if (!department) {
      setError('Lütfen bölümünüzü seçin.');
      return;
    }

    // Validate all questions are answered
    if (questionAnswers.some((a) => a < 1 || a > 4)) {
      setError('Lütfen tüm sorular için bir seçenek seçin.');
      return;
    }

    // Generate matchSignature from answers
    const matchSignature = generateMatchSignature(questionAnswers);

    setIsSubmitting(true);

    try {
      await register({
        email,
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        department,
        matchSignature,
      });
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiException) {
        // Handle specific error codes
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
    <div>
      <h2>Hesap Oluştur</h2>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="firstName">İsmin</label>
          <input
            type="text"
            id="firstName"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="İsminizi girin"
            required
            minLength={2}
            disabled={isSubmitting}
          />
        </div>
        <div>
          <label htmlFor="lastName">Soyismin</label>
          <input
            type="text"
            id="lastName"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Soyisminizi girin"
            required
            minLength={2}
            disabled={isSubmitting}
          />
        </div>
        <div>
          <label htmlFor="email">İTÜ Mail'in</label>
          <input
            type="email"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ornek@itu.edu.tr"
            required
            disabled={isSubmitting}
          />
        </div>
        <div>
          <label htmlFor="department">Bölümün</label>
          <select
            id="department"
            value={department}
            onChange={(e) => setDepartment(e.target.value as Department)}
            required
            disabled={isSubmitting}
          >
            <option value="">Bölüm seçin...</option>
            {DEPARTMENTS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {/* Questionnaire Section */}
        <div style={{ marginTop: '24px', marginBottom: '24px' }}>
          <h3>Eşleşme Soruları</h3>
          <p style={{ color: '#666', marginBottom: '16px' }}>
            {answeredCount}/11 soru cevaplandı
          </p>

          {QUESTIONS.map((question, qIndex) => (
            <div
              key={question.id}
              style={{
                marginBottom: '20px',
                padding: '16px',
                border: '1px solid #ddd',
                borderRadius: '8px',
                backgroundColor:
                  questionAnswers[qIndex] > 0 ? '#f0fff0' : '#fff',
              }}
            >
              <p style={{ fontWeight: 'bold', marginBottom: '12px' }}>
                {question.text}
              </p>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                {question.options.map((option, optIndex) => {
                  const optionValue = optIndex + 1; // 1-4
                  const isSelected = questionAnswers[qIndex] === optionValue;
                  return (
                    <button
                      key={optIndex}
                      type="button"
                      onClick={() => handleOptionSelect(qIndex, optionValue)}
                      disabled={isSubmitting}
                      style={{
                        padding: '10px 16px',
                        border: isSelected
                          ? '2px solid #007bff'
                          : '1px solid #ccc',
                        borderRadius: '6px',
                        backgroundColor: isSelected ? '#007bff' : '#fff',
                        color: isSelected ? '#fff' : '#333',
                        cursor: isSubmitting ? 'not-allowed' : 'pointer',
                        fontWeight: isSelected ? 'bold' : 'normal',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div>
          <label htmlFor="password">Şifren</label>
          <input
            type="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="En az 8 karakter"
            required
            minLength={8}
            disabled={isSubmitting}
          />
        </div>
        <div>
          <label htmlFor="confirmPassword">Şifreni Onayla</label>
          <input
            type="password"
            id="confirmPassword"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Şifreni tekrar gir"
            required
            minLength={8}
            disabled={isSubmitting}
          />
        </div>
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Kayıt yapılıyor...' : 'Hesap Oluştur'}
        </button>
      </form>
      <div>
        <p>
          Zaten hesabın var mı? <Link to="/auth/login">Giriş Yap</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
