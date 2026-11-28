import type { AppState, ChatMessage, DiscoveryQuestion, QuestionAnswer, User } from '../api/types';

/**
 * In-memory backend for `VITE_MOCK=true`. The session flag and phase live in localStorage
 * so a reload keeps you signed in and in the same phase; everything else resets on reload.
 */

export const PHASES: AppState[] = [
  'REGISTRATION_OPEN',
  'REGISTRATION_CLOSED',
  'MATCHED_PHASE',
  'DELIVERY_AND_CHAT_PHASE',
  'OVER',
];

const PHASE_KEY = 'mock:phase';
const SESSION_KEY = 'mock:session';

export function getPhase(): AppState {
  const stored = localStorage.getItem(PHASE_KEY) as AppState | null;
  return stored && PHASES.includes(stored) ? stored : 'DELIVERY_AND_CHAT_PHASE';
}

export function setPhase(phase: AppState): void {
  localStorage.setItem(PHASE_KEY, phase);
}

export const session = {
  get active() {
    return localStorage.getItem(SESSION_KEY) === '1';
  },
  start() {
    localStorage.setItem(SESSION_KEY, '1');
  },
  end() {
    localStorage.removeItem(SESSION_KEY);
  },
};

export const ACCESS_TOKEN = 'mock-access-token';

export const db: {
  user: User;
  partnerId: string;
  questions: DiscoveryQuestion[];
  myAnswers: QuestionAnswer[];
  partnerAnswers: QuestionAnswer[];
  messages: ChatMessage[];
} = {
  user: {
    id: 'user-me',
    email: 'test@itu.edu.tr',
    emailVerified: true,
    participant: {
      firstName: 'Test',
      lastName: 'Kullanıcı',
      gender: 'OTHER',
      department: 'BILGISAYAR_MUHENDISLIGI',
      matchSignature: 'ABCDE123412341200000',
    },
  },
  partnerId: 'user-partner',
  questions: [],
  myAnswers: [],
  partnerAnswers: [],
  messages: [],
};

const iso = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();

db.questions = [
  'En sevdiğin kış içeceği ne?',
  'Kampüste en sevdiğin yer neresi?',
  'Bir hediyede en çok neye önem verirsin?',
].map((text, i) => ({ id: `q${i + 1}`, text, createdAt: iso(60 * 24) }));

export function makeAnswer(participantId: string, questionId: string, answerText: string): QuestionAnswer {
  const question = db.questions.find((q) => q.id === questionId)!;
  return {
    id: `a-${participantId}-${questionId}`,
    participantId,
    questionId,
    answerText,
    createdAt: new Date().toISOString(),
    question,
  };
}

db.partnerAnswers = [makeAnswer(db.partnerId, 'q1', 'Salep, tarçınlı olsun.')];

db.messages = [
  { id: 'm1', senderId: db.partnerId, content: 'Selam! Hediyen yolda 🎁', createdAt: iso(90) },
  { id: 'm2', senderId: db.user.id, content: 'Harika, sabırsızlanıyorum!', createdAt: iso(85) },
];
