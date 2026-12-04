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

/** The ready-made account: signs in with any password. */
export const SEED_EMAIL = 'test@itu.edu.tr';

const ACCOUNTS_KEY = 'mock:accounts';
type Account = { password: string; user: User };

/** Accounts created through the register form, kept across reloads so you can sign in again. */
export const accounts = {
  all(): Record<string, Account> {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) ?? '{}') as Record<string, Account>;
  },
  get(email: string): Account | undefined {
    return this.all()[email.toLowerCase()];
  },
  save(password: string, user: User) {
    localStorage.setItem(
      ACCOUNTS_KEY,
      JSON.stringify({ ...this.all(), [user.email.toLowerCase()]: { password, user } })
    );
  },
  remove(email: string) {
    const all = this.all();
    delete all[email.toLowerCase()];
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(all));
  },
};

/** The signed-in email; `db.user` follows it. */
export const session = {
  get active() {
    return localStorage.getItem(SESSION_KEY) !== null;
  },
  start(user: User) {
    db.user = user;
    localStorage.setItem(SESSION_KEY, user.email);
  },
  end() {
    localStorage.removeItem(SESSION_KEY);
  },
};

/** Saves changes to the signed-in user (e.g. email verified) to its registered account. */
export function saveUser(): void {
  const account = accounts.get(db.user.email);
  if (account) accounts.save(account.password, db.user);
}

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
    email: SEED_EMAIL,
    emailVerified: true,
    participant: {
      firstName: 'Test',
      lastName: 'Kullanıcı',
      gender: 'OTHER',
      department: 'BILGISAYAR_MUHENDISLIGI',
      interests: ['film-sinema', 'kahve-kulturu', 'masa-oyunlari', 'yazilim'],
      answers: [1, 2, 3, 1, 2, 3, 4, 1, 2, 3],
      giftAvoidance: null,
    },
  },
  partnerId: 'user-partner',
  questions: [],
  myAnswers: [],
  partnerAnswers: [],
  messages: [],
};

export const seedUser: User = structuredClone(db.user);

// After a reload, sign back in as the registered account the session belongs to.
const sessionEmail = localStorage.getItem(SESSION_KEY);
const restored = sessionEmail ? accounts.get(sessionEmail) : undefined;
if (restored) db.user = restored.user;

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
