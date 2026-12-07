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

const NO_MATCH_KEY = 'mock:noMatch';

/** When on, the signed-in user is left without a match (GET /match → MATCH_NOT_FOUND). */
export const hasNoMatch = (): boolean => localStorage.getItem(NO_MATCH_KEY) === '1';

export function setNoMatch(on: boolean): void {
  if (on) localStorage.setItem(NO_MATCH_KEY, '1');
  else localStorage.removeItem(NO_MATCH_KEY);
}

const OBSERVERS_KEY = 'mock:observers';

export interface MockObserver {
  matchingOptOut: boolean;
  grantedBy: string;
  createdAt: string;
}

/** Read-only admins by user id (backend K-025), kept across reloads like the accounts. */
export const observers = {
  all(): Record<string, MockObserver> {
    return JSON.parse(localStorage.getItem(OBSERVERS_KEY) ?? '{}') as Record<string, MockObserver>;
  },
  get(userId: string): MockObserver | undefined {
    return this.all()[userId];
  },
  set(userId: string, observer: MockObserver | null) {
    const all = this.all();
    if (observer) all[userId] = observer;
    else delete all[userId];
    localStorage.setItem(OBSERVERS_KEY, JSON.stringify(all));
  },
};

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
  /** When the user last read the chat (ms); the partner's later messages are unread. */
  chatReadAt: number;
} = {
  user: {
    id: 'user-me',
    email: SEED_EMAIL,
    emailVerified: true,
    // The seed account is an organizer, so the admin panel button shows (sign in: src/mocks/admin.ts).
    isAdmin: true,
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
  chatReadAt: 0,
};

export const seedUser: User = structuredClone(db.user);

// After a reload, sign back in as the registered account the session belongs to.
const sessionEmail = localStorage.getItem(SESSION_KEY);
const restored = sessionEmail ? accounts.get(sessionEmail) : undefined;
if (restored) db.user = restored.user;

const iso = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();

// The discovery questions of 2-kesif-sorulari.pdf: 27 free-text, 5 with two options.
const TEXT_QUESTIONS = [
  "İTÜ'deki favori yerin neresi?",
  'Ne tarz müzik dinlersin?',
  'En sevdiğin müzik grubu/sanatçı nedir?',
  'En sevdiğin spor dalı?',
  "İTÜ'den en sevdiğin hobi kulübü?",
  'Hayatta en tutkulu olduğun şey?',
  'En sevdiğin yazar?',
  'Tekrar tekrar izleyebileceğin film veya dizi?',
  'Asla almak istemeyeceğin hediye çeşitleri?',
  'Bir ayda en çok para harcadığın şey?',
  'Sıkıldığında ne yaparsın?',
  'Yeni bir hobi edinecek olsan neyi seçerdin?',
  'Final haftası bitince ilk yapacağın şey?',
  "2026'da kampüste yaşadığın en unutulmaz an?",
  '2027 için kendine koyduğun en gerçekçi hedef?',
  "2026'da İTÜ'de yaşadığın en kaotik an?",
  "2026'da seni en çok değiştiren olay?",
  "2026'da İTÜ'de en çok yaptığın aktivite?",
  'Küçük ama seni mutlu eden bir şey?',
  'Son zamanlarda almayı düşünüp ertelediğin bir şey?',
  'En sevdiğin atıştırmalık veya tatlı?',
  'Hangi kokuları seversin?',
  'Bayıldığın bir evren/karakter var mı? (Harry Potter, Marvel, Ghibli…)',
  'Biriktirdiğin ya da koleksiyonunu yaptığın bir şey?',
  'Telefonunda en çok vakit geçirdiğin uygulama?',
  'Kışın vazgeçilmezin? (kalın çorap, termos, battaniye…)',
  'En sık giydiğin renk hangisi?',
];
const CHOICE_QUESTIONS: [string, string[]][] = [
  ['Evde mi dışarıda mı vakit geçirmeyi tercih edersin?', ['Evde', 'Dışarıda']],
  ['Sabah insanı mısın, gece insanı mı?', ['Sabah', 'Gece']],
  ['Dram mı komedi mi?', ['Dram', 'Komedi']],
  ['Günlük giyimde rahat mı şık mı?', ['Rahat', 'Şık']],
  ['Tatlı mı tuzlu mu?', ['Tatlı', 'Tuzlu']],
];

db.questions = [
  ...TEXT_QUESTIONS.map((text) => ({ text, type: 'TEXT' as const })),
  ...CHOICE_QUESTIONS.map(([text, options]) => ({ text, type: 'CHOICE' as const, options })),
].map((question, i) => ({ id: `q${i + 1}`, ...question, createdAt: iso(60 * 24) }));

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

db.partnerAnswers = [
  makeAnswer(db.partnerId, 'q21', 'Bitter çikolata, bir de lotus 😋'),
  makeAnswer(db.partnerId, 'q29', 'Gece'),
];

db.messages = [
  { id: 'm1', senderId: db.partnerId, content: 'Selam! Hediyen yolda 🎁', createdAt: iso(90) },
  { id: 'm2', senderId: db.user.id, content: 'Harika, sabırsızlanıyorum!', createdAt: iso(85) },
];
