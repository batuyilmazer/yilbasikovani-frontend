/**
 * Mock of the backend's admin API (`/admin/*`) for `npm run dev:mock`.
 * Sign in with ADMIN_EMAIL / ADMIN_PASSWORD below. Data is generated and lives in memory;
 * the phase is shared with the user-facing mock (changing it here changes the app).
 * Observers (read-only admins) are kept in localStorage: grant the test user here, or open the
 * app with `?mockObserver=1`, then open the panel signed in as the test user.
 */
import { http, HttpResponse, type HttpResponseResolver } from 'msw';
import {
  DEPARTMENT_LABELS,
  type AppState,
  type ChatMessage,
  type Department,
  type Gender,
} from '../api/types';
import { ACCESS_TOKEN, PHASES, db, getPhase, observers, setPhase } from './state';
import { allDrawGuesses } from './drawGuess';
import { announcements, contentReports, type Audience, type MockAnnouncement } from './content';
import { wordRaceHistory } from './wordRace';
import { HOBBIES, QUESTIONS } from '../pages/auth/registrationQuestions';

export const ADMIN_EMAIL = 'admin@itu.edu.tr';
export const ADMIN_PASSWORD = 'admin123';
const ADMIN_TOKEN = 'mock-admin-token';
/** Token of an observer session; the observer is always the signed-in test user. */
const OBSERVER_TOKEN = 'mock-observer-token';
/** The writes an observer may make (backend #32). */
const OBSERVER_WRITABLE = [
  /^PUT \/admin\/observer\/matching-opt-out$/,
  /^PATCH \/admin\/(reports|content-reports)\/[^/]+$/,
  /^POST \/admin\/(reports|content-reports)\/[^/]+\/actions$/,
];
/** What only the main admin may read (backend #31). */
const OBSERVER_FORBIDDEN = [
  /^\/admin\/users\/[^/]+$/,
  /^\/admin\/matches\/[^/]+\/messages$/,
  /^\/admin\/(matching\/presets|audit-log|features|questions|announcements|inactivity)$/,
];

const fail = (status: number, error: string, message = error) =>
  HttpResponse.json({ error, message }, { status });

/** Who made the current admin call: the main admin or the observer (for the audit log). */
let actor: { email: string; role: 'admin' | 'observer' } = { email: ADMIN_EMAIL, role: 'admin' };

const admin =
  (resolver: HttpResponseResolver): HttpResponseResolver =>
  (info) => {
    const header = info.request.headers.get('Authorization');
    if (!header) return fail(401, 'UNAUTHORIZED', 'No token provided.');
    if (header === `Bearer ${ADMIN_TOKEN}`) {
      actor = { email: ADMIN_EMAIL, role: 'admin' };
      return resolver(info);
    }
    if (header === `Bearer ${OBSERVER_TOKEN}` && observers.get(db.user.id)) {
      const { method, url } = info.request;
      const { pathname } = new URL(url);
      if (method !== 'GET' && !OBSERVER_WRITABLE.some((allowed) => allowed.test(`${method} ${pathname}`)))
        return fail(403, 'ADMIN_READ_ONLY', 'Observers can only view.');
      if (method === 'GET' && OBSERVER_FORBIDDEN.some((closed) => closed.test(pathname)))
        return fail(403, 'ADMIN_FORBIDDEN_FOR_OBSERVER', 'Not available to observer admins.');
      actor = { email: db.user.email, role: 'observer' };
      return resolver(info);
    }
    return fail(403, 'FORBIDDEN', 'Admin access required');
  };

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();
const now = () => new Date().toISOString();

function paged<T>(request: Request, all: T[]) {
  const params = new URL(request.url).searchParams;
  const page = Math.max(1, Number(params.get('page') ?? 1));
  const pageSize = Math.min(200, Math.max(1, Number(params.get('pageSize') ?? 50)));
  return HttpResponse.json({
    items: all.slice((page - 1) * pageSize, page * pageSize),
    pagination: { page, pageSize, total: all.length },
  });
}

const params = (request: Request) => new URL(request.url).searchParams;
const bool = (value: string | null) => (value === null || value === '' ? undefined : value === 'true');
const includes = (text: string | null | undefined, needle: string | null) =>
  !needle || (text ?? '').toLocaleLowerCase('tr').includes(needle.toLocaleLowerCase('tr'));

// --- audit log ---
interface Audit {
  id: string;
  adminEmail: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: unknown;
  createdAt: string;
}
const audit: Audit[] = [];
let auditId = 1;
const record = (
  action: string,
  targetType: string | null,
  targetId: string | null,
  details: unknown = null
) =>
  audit.unshift({
    id: `audit-${auditId++}`,
    adminEmail: actor.email,
    action,
    targetType,
    targetId,
    details,
    createdAt: now(),
  });

// --- users ---
const FIRST = [
  'Ayşe',
  'Mehmet',
  'Zeynep',
  'Can',
  'Elif',
  'Burak',
  'Deniz',
  'Ece',
  'Emre',
  'Selin',
  'Kerem',
  'Defne',
  'Mert',
  'İpek',
  'Arda',
];
const LAST = ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Öztürk', 'Aydın', 'Arslan', 'Doğan', 'Koç'];
const DEPARTMENTS = Object.keys(DEPARTMENT_LABELS) as Department[];
const GENDERS: Gender[] = ['FEMALE', 'MALE', 'OTHER'];
const ASCII: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };

const slug = (text: string) => text.toLocaleLowerCase('tr').replace(/[çğıöşü]/g, (c) => ASCII[c] ?? c);
// Seven years against 10 last and 15 first names: no two of the 42 users share an address.
const ENTRY_YEARS = [26, 25, 24, 23, 22, 21, 20];
/** ITU-style student addresses (`yilmazay23`), and two staff addresses (no entry year). */
const emailOf = (firstName: string, lastName: string, i: number) =>
  i % 20 === 9
    ? `${slug(firstName)}.${slug(lastName)}@itu.edu.tr`
    : `${slug(lastName)}${slug(firstName).slice(0, 2)}${ENTRY_YEARS[i % ENTRY_YEARS.length]}@itu.edu.tr`;
/**
 * Entry year from the address, like the backend: a local part that starts with a letter and ends
 * in two digits is 2000 + digits; anything else, or a year in the future, is not a student.
 */
const entryYearOf = (email: string) => {
  const digits = /^[a-z].*?(\d{2})$/i.exec(email.split('@')[0])?.[1];
  const year = digits ? 2000 + Number(digits) : null;
  return year && year <= new Date().getFullYear() ? year : null;
};

interface MockUser {
  id: string;
  email: string;
  emailVerified: boolean;
  isSuspended: boolean;
  failedLoginCount: number;
  lockUntil: string | null;
  lastLoginAt: string | null;
  nickname: string | null;
  suspendedAt: string | null;
  suspendReason: string | null;
  createdAt: string;
  participant: {
    firstName: string;
    lastName: string;
    gender: Gender;
    department: Department;
    interests: string[];
    answers: number[];
    createdAt: string;
  } | null;
}

/**
 * 3–7 distinct hobby keys and 10 answers per generated user (backend #12 shape). Neighbours
 * share 0–2 hobbies and some answers, so the mock scores spread out.
 */
const surveyOf = (i: number) => {
  const shared = Array.from({ length: i % 3 }, (_, k) => (Math.floor(i / 4) * 13 + k * 41) % HOBBIES.length);
  const own = Array.from({ length: 7 }, (_, k) => (i * 7 + k * 11) % HOBBIES.length);
  const picks = [...new Set([...shared, ...own])].slice(0, 3 + (i % 5));
  return {
    interests: picks.map((index) => HOBBIES[index].key),
    answers: QUESTIONS.map(
      (question, q) => 1 + (((q % 2 ? Math.floor(i / 4) : i) + q) % question.options.length)
    ),
  };
};

const users: MockUser[] = Array.from({ length: 42 }, (_, i) => {
  const firstName = FIRST[i % FIRST.length];
  const lastName = LAST[(i * 7) % LAST.length];
  const id = i === 0 ? db.user.id : i === 1 ? db.partnerId : `user-${i + 1}`;
  return {
    id,
    email: i === 0 ? db.user.email : emailOf(firstName, lastName, i),
    emailVerified: i % 9 !== 5,
    isSuspended: i === 13,
    failedLoginCount: i === 17 ? 5 : 0,
    lockUntil: i === 17 ? new Date(Date.now() + 10 * 60_000).toISOString() : null,
    // Up to 8 days ago, and one who never signed in (for the inactive list).
    lastLoginAt: i === 7 ? null : ago(i * 5),
    nickname: i % 4 === 0 ? `oyuncu${i}` : null,
    suspendedAt: i === 13 ? ago(20) : null,
    suspendReason: i === 13 ? 'Sohbette hakaret' : null,
    createdAt: ago(400 - i * 5),
    participant:
      i % 11 === 10
        ? null
        : {
            firstName: i === 0 ? 'Test' : firstName,
            lastName: i === 0 ? 'Kullanıcı' : lastName,
            gender: GENDERS[i % 3],
            department: DEPARTMENTS[(i * 5) % DEPARTMENTS.length],
            ...(i === 0 && db.user.participant?.interests && db.user.participant.answers
              ? { interests: db.user.participant.interests, answers: db.user.participant.answers }
              : surveyOf(i)),
            createdAt: ago(390 - i * 5),
          },
  };
});
const userById = (id: string) => users.find((user) => user.id === id);
/** In the matching pool: verified, not suspended, and not an observer who opted out. */
const eligible = (user: MockUser) =>
  !!user.participant && user.emailVerified && !user.isSuspended && !observers.get(user.id)?.matchingOptOut;
const side = (id: string) => {
  const user = userById(id)!;
  return {
    userId: id,
    firstName: user.participant!.firstName,
    lastName: user.participant!.lastName,
    user: { email: user.email },
  };
};

// --- matches (the first 24 eligible users pair up) ---
interface MockMatch {
  id: string;
  participantAId: string;
  participantBId: string;
  createdAt: string;
  score: number | null;
  matchingRunId: string | null;
  endedAt?: string;
}
/** Rough stand-in for the backend score: 10 per shared hobby, 3 × share of equal answers. */
const scoreOf = (aId: string, bId: string) => {
  const a = userById(aId)!.participant!;
  const b = userById(bId)!.participant!;
  const shared = a.interests.filter((key) => b.interests.includes(key)).length;
  const same = a.answers.filter((answer, i) => answer === b.answers[i]).length;
  return Math.round((10 * shared + (3 * same) / a.answers.length) * 1000) / 1000;
};
/** Below this the panel flags a match (backend LOW_SCORE). */
const LOW_SCORE = 3;
/** The last `GET /matching/preview`, as `/matching/preview/latest` returns it. */
let latestPreview: Record<string, unknown> | null = null;
let previewId = 1;
let previewRunning = false;

// --- preset pairs (K-026): the admin pairs people before matching ---
interface MockPreset {
  id: string;
  participantAId: string;
  participantBId: string;
  createdBy: string;
  createdAt: string;
}
const presets: MockPreset[] = [];
let presetId = 1;
const isPresetPair = (aId: string, bId: string) =>
  presets.some(
    (p) =>
      (p.participantAId === aId && p.participantBId === bId) ||
      (p.participantAId === bId && p.participantBId === aId)
  );

/** Like the backend's run plan: presets first (skipped if a side is not eligible), then the rest. */
function matchingPlan() {
  const pool = users.filter(eligible);
  const inPool = new Set(pool.map((u) => u.id));
  const used = new Set<string>();
  const presetPairs: [MockUser, MockUser][] = [];
  const skippedPresetIds: string[] = [];
  for (const preset of presets) {
    if (inPool.has(preset.participantAId) && inPool.has(preset.participantBId)) {
      presetPairs.push([userById(preset.participantAId)!, userById(preset.participantBId)!]);
      used.add(preset.participantAId).add(preset.participantBId);
    } else skippedPresetIds.push(preset.id);
  }
  const rest = pool.filter((u) => !used.has(u.id));
  const pairs: [MockUser, MockUser][] = Array.from({ length: Math.floor(rest.length / 2) }, (_, i) => [
    rest[2 * i],
    rest[2 * i + 1],
  ]);
  const solo = rest.length % 2 ? rest[rest.length - 1] : null;
  return { pool, presetPairs, pairs: [...presetPairs, ...pairs], solo, skippedPresetIds };
}
let matchingRun = 1;
let matchId = 1;
const matches: MockMatch[] = [];
/** Closed by re-matching (K-032). */
const endedMatches: MockMatch[] = [];
{
  const pool = users.filter(eligible).slice(0, 24);
  for (let i = 0; i + 1 < pool.length; i += 2)
    matches.push({
      id: `match-${matchId++}`,
      participantAId: pool[i].id,
      participantBId: pool[i + 1].id,
      createdAt: ago(100),
      score: scoreOf(pool[i].id, pool[i + 1].id),
      matchingRunId: 'run-0',
    });
}
const isMatched = (id: string) => matches.some((m) => m.participantAId === id || m.participantBId === id);

// --- inactive people (K-031) ---
/** `match:user` → when the warning mail for that match was sent. */
const inactivityWarnings = new Map<string, string>();
/** Like the backend: each side of a match on its own, without preset pairs and suspended accounts. */
function assessInactivity(seenWithinDays: number) {
  const evaluated = matches.filter((m) => !isPresetPair(m.participantAId, m.participantBId));
  const sides = evaluated.flatMap((m) => [
    { match: m, user: userById(m.participantAId)!, partnerId: m.participantBId },
    { match: m, user: userById(m.participantBId)!, partnerId: m.participantAId },
  ]);
  const rows = sides.filter(({ user }) => !user.isSuspended);
  const notSeenFor = (user: MockUser, days: number) =>
    !user.lastLoginAt || Date.parse(user.lastLoginAt) < Date.now() - days * DAY;
  const inactive = rows
    .map(({ match, user, partnerId }) => ({
      userId: user.id,
      email: user.email,
      firstName: user.participant?.firstName ?? '',
      lastName: user.participant?.lastName ?? '',
      matchId: match.id,
      partnerId,
      matchCreatedAt: match.createdAt,
      lastSeenAt: user.lastLoginAt,
      reasons: [
        ...(notSeenFor(user, seenWithinDays) ? ['NOT_SEEN'] : []),
        ...(users.indexOf(user) % 3 === 1 ? ['NO_ENGAGEMENT'] : []),
      ],
      warnedAt: inactivityWarnings.get(`${match.id}:${user.id}`) ?? null,
    }))
    .filter((row) => row.reasons.length > 0)
    .map((row, _, all) => ({
      ...row,
      partnerInactive: all.some((other) => other.matchId === row.matchId && other.userId === row.partnerId),
    }));
  const only = (reason: string) =>
    inactive.filter((r) => r.reasons.length === 1 && r.reasons[0] === reason).length;
  const bothInactive = inactive.filter((r) => r.partnerInactive).length / 2;
  return {
    params: { seenWithinDays, evaluatedAt: now() },
    summary: {
      evaluated: rows.length,
      inactive: inactive.length,
      notSeenOnly: only('NOT_SEEN'),
      noEngagementOnly: only('NO_ENGAGEMENT'),
      both: inactive.filter((r) => r.reasons.length === 2).length,
      neverSeen: rows.filter(({ user }) => !user.lastLoginAt).length,
      pairs: { bothInactive, oneInactive: inactive.length - 2 * bothInactive },
      notSeenByDays: Object.fromEntries(
        [1, 2, 3, 5, 7].map((d) => [d, rows.filter(({ user }) => notSeenFor(user, d)).length])
      ),
      presetPairsSkipped: matches.length - evaluated.length,
      suspendedSkipped: sides.length - rows.length,
      alreadyWarned: inactive.filter((r) => r.warnedAt).length,
    },
    users: inactive,
  };
}
const validSeenWithinDays = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 30;

const soloOf = (user: MockUser) => ({
  userId: user.id,
  firstName: user.participant!.firstName,
  lastName: user.participant!.lastName,
  email: user.email,
});
/** Value → count, most frequent first (like the backend's statistics). */
const tally = (values: string[]) =>
  [...values.reduce((map, v) => map.set(v, (map.get(v) ?? 0) + 1), new Map<string, number>())].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
  );
const messagesOf = (m: MockMatch) =>
  Array.from({ length: (Number(m.id.split('-')[1]) * 3) % 7 }, (_, i) => ({
    id: `${m.id}-msg-${i}`,
    matchId: m.id,
    senderId: i % 2 ? m.participantBId : m.participantAId,
    content: [
      'Selam! 🎄',
      'Merhaba, hediyen yolda 🎁',
      'Çok merak ettim',
      'Kahve sever misin?',
      'Bayılırım ☕',
      'Harika!',
    ][i % 6],
    createdAt: ago(48 - i),
  }));
const presentMatch = (m: MockMatch) => ({
  ...m,
  participantA: side(m.participantAId),
  participantB: side(m.participantBId),
  _count: { messages: messagesOf(m).length, reports: matchReports.filter((r) => r.matchId === m.id).length },
});

// --- match reports ---
type ReportStatus = 'OPEN' | 'RESOLVED' | 'DISMISSED';
const wasPair = (aId: string, bId: string) =>
  endedMatches.some((m) => [m.participantAId, m.participantBId].every((id) => id === aId || id === bId));

/**
 * Like the backend, simplified: the warned person of each half-inactive match goes to one pool and
 * the active partner to the other; with an odd number one match stays. The deadline of the warning
 * is not awaited, so the whole flow can be tried at once.
 */
function rematchPlan(seenWithinDays: number) {
  const { users: inactive, summary } = assessInactivity(seenWithinDays);
  const person = (id: string) => {
    const { email, participant } = userById(id)!;
    return {
      userId: id,
      email,
      firstName: participant?.firstName ?? '',
      lastName: participant?.lastName ?? '',
    };
  };
  const half = inactive.filter((r) => !r.partnerInactive && !userById(r.partnerId)!.isSuspended);
  const splits = half.filter((r) => r.warnedAt);
  const kept = splits.length % 2 ? splits.splice(0, 1) : [];
  const pairUp = (ids: string[]) =>
    Array.from({ length: ids.length / 2 }, (_, i) => {
      const score = scoreOf(ids[2 * i], ids[2 * i + 1]);
      return {
        participantA: person(ids[2 * i]),
        participantB: person(ids[2 * i + 1]),
        score,
        lowScore: score < LOW_SCORE,
      };
    });
  const inactivePairs = pairUp(splits.map((r) => r.userId));
  const activePairs = pairUp(splits.map((r) => r.partnerId));
  return {
    ended: splits.map((r) => matches.find((m) => m.id === r.matchId)!),
    pairs: [...inactivePairs, ...activePairs],
    inactivePairs,
    activePairs,
    kept: {
      pairs: kept.map((r) => ({
        matchId: r.matchId,
        inactive: person(r.userId),
        active: person(r.partnerId),
      })),
      people: [],
    },
    untouched: {
      bothInactivePairs: summary.pairs.bothInactive,
      notWarned: half.filter((r) => !r.warnedAt).length,
      deadlinePending: 0,
      unmatchedNotSeen: 0,
      presetPairs: summary.presetPairsSkipped,
    },
  };
}

interface MockMatchReport {
  id: string;
  matchId: string;
  reporterId: string;
  scope: 'CHAT' | 'QUESTIONS';
  description: string | null;
  reportedMessages: ChatMessage[];
  status: ReportStatus;
  adminNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
}
/**
 * match-2: with the reported messages; match-3: about questions; match-4: from before backend #33.
 * match-1 is the test user's and has none, so a report can be sent from the app.
 */
const matchReports: MockMatchReport[] = matches.slice(1, 4).map((m, i) => ({
  id: `mrep-${i + 1}`,
  matchId: m.id,
  reporterId: m.participantAId,
  scope: i === 1 ? 'QUESTIONS' : 'CHAT',
  description: i === 1 ? 'Sorulara anlamsız cevaplar verilmiş.' : 'Sohbette rahatsız edici mesajlar attı.',
  reportedMessages:
    i === 0
      ? [
          { id: 'rm-1', senderId: m.participantBId, content: 'Cevap versene!!', createdAt: ago(8) },
          { id: 'rm-2', senderId: m.participantBId, content: 'Hediyeni almayacağım.', createdAt: ago(7) },
        ]
      : [],
  status: 'OPEN',
  adminNote: null,
  resolvedAt: null,
  createdAt: ago(6 + i),
}));

/** `POST /match/report` of the test user, whose match is the first one here. */
export function addMatchReport(
  report: Pick<MockMatchReport, 'scope' | 'description' | 'reportedMessages'>
): { id: string } | null {
  const open = matchReports.some(
    (r) => r.reporterId === db.user.id && r.scope === report.scope && r.status === 'OPEN'
  );
  if (open) return null;
  const saved: MockMatchReport = {
    id: `mrep-${matchReports.length + 1}`,
    matchId: matches[0].id,
    reporterId: db.user.id,
    status: 'OPEN',
    adminNote: null,
    resolvedAt: null,
    createdAt: now(),
    ...report,
  };
  matchReports.unshift(saved);
  return saved;
}

/** `POST /admin/{reports,content-reports}/:id/actions` (backend #32). */
async function actOnReport(
  request: Request,
  report: { id: string; status: ReportStatus; resolvedAt: string | null },
  targetUserId: string | null,
  allowed: string[],
  kind: 'report' | 'content-report'
) {
  const { action, reason } = (await request.json()) as { action?: string; reason?: string };
  if ((action !== 'SUSPEND' && action !== 'RESET_NICKNAME') || !reason?.trim() || reason.length > 500)
    return fail(400, 'VALIDATION_ERROR');
  if (!targetUserId || !allowed.includes(action)) return fail(400, 'ACTION_NOT_ALLOWED');
  const user = userById(targetUserId);
  if (!user) return fail(404, 'USER_NOT_FOUND');
  if (action === 'SUSPEND') {
    if (user.isSuspended) return fail(409, 'ALREADY_SUSPENDED');
    Object.assign(user, { isSuspended: true, suspendedAt: now(), suspendReason: reason });
  } else {
    user.nickname = null;
    if (user.id === db.user.id) db.user = { ...db.user, nickname: null };
  }
  if (report.status === 'OPEN') Object.assign(report, { status: 'RESOLVED', resolvedAt: now() });
  const name = action === 'SUSPEND' ? 'suspend' : 'reset-nickname';
  record(`${kind}.action.${name}`, 'user', user.id, { reason, reportId: report.id });
  return HttpResponse.json({
    report,
    user: { id: user.id, isSuspended: user.isSuspended, nickname: user.nickname },
  });
}

// --- features ---
const features = [
  { key: 'push', description: 'Web push bildirimleri', enabled: true, config: null, updatedAt: ago(200) },
  {
    key: 'announcements',
    description: 'Uygulama içi duyurular',
    enabled: true,
    config: null,
    updatedAt: ago(200),
  },
  {
    key: 'place',
    description: 'İTÜPlace (kullanılmıyor)',
    enabled: false,
    config: null,
    updatedAt: ago(300),
  },
  {
    key: 'game.wordRace',
    description: 'Kelime yarışı',
    enabled: true,
    config: { baseSpeed: 0.1, minTopicWords: 7 },
    updatedAt: ago(50),
  },
  {
    key: 'game.drawGuess',
    description: 'Eşle çiz-tahmin',
    enabled: true,
    config: { maxPerDay: 20 },
    updatedAt: ago(50),
  },
];

// --- settings ---
const settings = {
  registrationDeadline: new Date(Date.now() - 6 * DAY).toISOString(),
  matchingDate: new Date(Date.now() - 3 * DAY).toISOString(),
  revealDate: new Date(Date.now() + 10 * DAY).toISOString(),
  eventEndDate: new Date(Date.now() + 14 * DAY).toISOString() as string | null,
  updatedAt: ago(72),
};
const presentSettings = () => ({ id: 1, currentState: getPhase(), ...settings });

// --- game topics ---
interface Topic {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  words: string[];
  /** Alternative spelling → its answers (backend #36). */
  aliases: Map<string, string[]>;
}
let topicId = 1;
const topics: Topic[] = [
  ['Meyveler', ['elma', 'armut', 'muz', 'kiraz', 'çilek', 'kivi', 'erik', 'incir']],
  ['Hayvanlar', ['kedi', 'köpek', 'aslan', 'zürafa', 'penguen', 'kartal']],
  ['Şehirler', ['istanbul', 'ankara', 'izmir', 'bursa', 'trabzon']],
].map(([name, words]) => ({
  id: `topic-${topicId++}`,
  name: name as string,
  isActive: true,
  createdAt: ago(500),
  words: words as string[],
  aliases: new Map(name === 'Meyveler' ? [['kiwi', ['kivi']]] : []),
}));
const presentTopic = ({ words, aliases, ...topic }: Topic) => ({
  ...topic,
  wordCount: words.length,
  aliasCount: aliases.size,
});
type WordInput = string | { word: string; aliases?: string[] };
interface WordsBody {
  words?: WordInput[];
  text?: string;
}
const splitWords = (body: WordsBody) =>
  [...(body.words ?? []), ...(body.text ?? '').split(/[\n,;]/)]
    .map((entry) =>
      typeof entry === 'string' ? { word: entry.trim(), aliases: [] } : { aliases: [], ...entry }
    )
    .filter((entry) => entry.word);
/** Like the backend: a spelling that is an answer without aliases of its own becomes an alias. */
function insertWords(topic: Topic, body: WordsBody) {
  const entries = splitWords(body);
  const conflicts: string[] = [];
  const converted: string[] = [];
  let added = 0;
  let aliasesAdded = 0;
  for (const { word } of entries) {
    if (topic.aliases.has(word)) conflicts.push(word);
    else if (!topic.words.includes(word)) {
      topic.words.push(word);
      added += 1;
    }
  }
  for (const { word, aliases } of entries) {
    if (!topic.words.includes(word)) continue;
    for (const alias of aliases) {
      if (alias === word) continue;
      const hasOwn = [...topic.aliases.values()].some((answers) => answers.includes(alias));
      if (hasOwn || entries.some((entry) => entry.word === alias)) {
        conflicts.push(alias);
        continue;
      }
      if (topic.words.includes(alias)) {
        topic.words = topic.words.filter((w) => w !== alias);
        converted.push(alias);
      }
      const answers = topic.aliases.get(alias);
      if (!answers) aliasesAdded += 1;
      topic.aliases.set(alias, [...new Set([...(answers ?? []), word])]);
    }
  }
  return { added, skipped: entries.length - added, aliasesAdded, converted, conflicts };
}
function removeWords(topic: Topic, body: WordsBody) {
  const gone = splitWords(body).map((entry) => entry.word);
  const before = { words: topic.words.length, aliases: topic.aliases.size };
  topic.words = topic.words.filter((word) => !gone.includes(word));
  topic.aliases = new Map(
    [...topic.aliases]
      .filter(([alias]) => !gone.includes(alias))
      .map(([alias, answers]): [string, string[]] => [alias, answers.filter((a) => !gone.includes(a))])
      .filter(([, answers]) => answers.length)
  );
  return {
    removed: before.words - topic.words.length,
    aliasesRemoved: before.aliases - topic.aliases.size,
  };
}

// --- word race games (the signed-in user's history plus a few others) ---
const otherGames = Array.from({ length: 6 }, (_, i) => ({
  id: `admin-game-${i + 1}`,
  mode: i % 2 ? 'RANDOM' : 'MATCH',
  status: i === 0 ? 'ACTIVE' : 'FINISHED',
  topicId: 'topic-1',
  topicName: 'Meyveler',
  playerAId: users[2 + i].id,
  playerBId: users[3 + i].id,
  winnerId: i === 0 ? null : users[2 + i].id,
  endReason: i === 0 ? null : 'TIMEOUT',
  startedAt: ago(i * 5 + 1),
  endedAt: i === 0 ? null : ago(i * 5 + 0.9),
  _count: { moves: 4 + i },
}));
const allWordRaceGames = () => [
  ...wordRaceHistory.map((g) => ({
    id: g.id,
    mode: g.mode,
    status: 'FINISHED',
    topicId: 'mock-fruits',
    topicName: g.topic,
    playerAId: db.user.id,
    playerBId: 'partner' in g.opponent ? db.partnerId : 'user-stranger',
    winnerId: g.result === 'WIN' ? db.user.id : null,
    endReason: g.endReason,
    startedAt: g.startedAt,
    endedAt: g.endedAt,
    _count: { moves: g.moveCount },
  })),
  ...otherGames,
];

// --- announcements (shared with the user-facing mock) ---
let announcementId = 100;
const AUDIENCE_SIZE: Record<Audience, number> = {
  ALL: 42,
  VERIFIED: 37,
  UNVERIFIED: 5,
  MATCHED: 24,
  UNMATCHED: 13,
};

function validateAnnouncement(
  body: Partial<MockAnnouncement> & { publishAt?: string | null },
  partial: boolean
) {
  if (!partial && (!body.title?.trim() || !body.body?.trim() || !body.audience))
    return fail(400, 'VALIDATION_ERROR');
  if (body.title && body.title.length > 150) return fail(400, 'VALIDATION_ERROR');
  if (body.body && body.body.length > 2000) return fail(400, 'VALIDATION_ERROR');
  if (body.url && !/^\/(?!\/)\S*$/.test(body.url)) return fail(400, 'VALIDATION_ERROR');
  if (body.channels && !body.channels.inApp && !body.channels.push && !body.channels.email)
    return fail(400, 'NO_CHANNEL');
  if (body.publishAt && Date.parse(body.publishAt) < Date.now()) return fail(400, 'INVALID_PUBLISH_AT');
  return null;
}

export const adminHandlers = [
  http.post('/admin/login', async ({ request }) => {
    const { email, password } = (await request.json()) as { email?: string; password?: string };
    if (email?.toLowerCase() !== ADMIN_EMAIL || password !== ADMIN_PASSWORD)
      return fail(401, 'INVALID_CREDENTIALS', 'Invalid credentials.');
    return HttpResponse.json({ access: ADMIN_TOKEN });
  }),
  http.get(
    '/admin/me',
    admin(() => HttpResponse.json({ admin: { email: actor.email, role: actor.role } }))
  ),

  // --- observers (read-only admins) ---
  http.post('/admin/observer/session', ({ request }) => {
    if (request.headers.get('Authorization') !== `Bearer ${ACCESS_TOKEN}`)
      return fail(401, 'UNAUTHORIZED', 'No token provided.');
    if (!observers.get(db.user.id)) return fail(403, 'NOT_AN_OBSERVER', 'You are not an observer admin.');
    return HttpResponse.json({ access: OBSERVER_TOKEN });
  }),
  http.get(
    '/admin/observers',
    admin(() =>
      HttpResponse.json({
        observers: Object.entries(observers.all()).map(([userId, observer]) => {
          const user = userById(userId);
          return {
            userId,
            ...observer,
            email: user?.email ?? db.user.email,
            firstName: user?.participant?.firstName ?? null,
            lastName: user?.participant?.lastName ?? null,
            active: user ? user.emailVerified && !user.isSuspended : true,
          };
        }),
      })
    )
  ),
  http.post(
    '/admin/observers',
    admin(async ({ request }) => {
      const { userId, confirmEmail } = (await request.json()) as { userId: string; confirmEmail: string };
      const user = userById(userId);
      if (!user) return fail(404, 'USER_NOT_FOUND');
      if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase())
        return fail(400, 'EMAIL_CONFIRMATION_MISMATCH');
      if (!user.emailVerified || user.isSuspended) return fail(409, 'NOT_ELIGIBLE');
      if (observers.get(userId)) return fail(409, 'ALREADY_OBSERVER');
      const observer = { matchingOptOut: false, grantedBy: actor.email, createdAt: now() };
      observers.set(userId, observer);
      record('observer.grant', 'user', userId, { email: user.email });
      return HttpResponse.json({ observer: { userId, ...observer } }, { status: 201 });
    })
  ),
  http.delete(
    '/admin/observers/:id',
    admin(({ params }) => {
      const userId = String(params.id);
      const observer = observers.get(userId);
      if (!observer) return fail(404, 'OBSERVER_NOT_FOUND');
      observers.set(userId, null);
      record('observer.revoke', 'user', userId, { matchingOptOut: observer.matchingOptOut });
      return HttpResponse.json({ userId, revoked: true });
    })
  ),
  http.get(
    '/admin/observer/matching-opt-out',
    admin(() =>
      actor.role === 'observer'
        ? HttpResponse.json({ matchingOptOut: observers.get(db.user.id)?.matchingOptOut ?? false })
        : fail(403, 'NOT_AN_OBSERVER')
    )
  ),
  http.put(
    '/admin/observer/matching-opt-out',
    admin(async ({ request }) => {
      if (actor.role !== 'observer') return fail(403, 'NOT_AN_OBSERVER');
      const { matchingOptOut } = (await request.json()) as { matchingOptOut: boolean };
      if (getPhase() !== 'REGISTRATION_OPEN' && getPhase() !== 'REGISTRATION_CLOSED')
        return fail(400, 'PHASE_NOT_OPEN');
      if (isMatched(db.user.id)) return fail(409, 'ALREADY_MATCHED');
      observers.set(db.user.id, { ...observers.get(db.user.id)!, matchingOptOut });
      record('observer.matchingOptOut', 'user', db.user.id, { matchingOptOut });
      return HttpResponse.json({ matchingOptOut });
    })
  ),

  http.get(
    '/admin/overview',
    admin(() =>
      HttpResponse.json({
        overview: {
          phase: getPhase(),
          users: {
            total: users.length,
            verified: users.filter((u) => u.emailVerified).length,
            unverified: users.filter((u) => !u.emailVerified).length,
            suspended: users.filter((u) => u.isSuspended).length,
            locked: users.filter((u) => u.lockUntil && Date.parse(u.lockUntil) > Date.now()).length,
          },
          participants: {
            total: users.filter((u) => u.participant).length,
            eligible: users.filter(eligible).length,
          },
          matches: {
            total: matches.length,
            unmatchedEligible: users.filter((u) => eligible(u) && !isMatched(u.id)).length,
          },
          reports: { open: matchReports.filter((r) => r.status === 'OPEN').length },
          messages: { total: matches.reduce((sum, m) => sum + messagesOf(m).length, 0) },
          mailQueue: { waiting: 0, active: 0, completed: 312, failed: 2, delayed: 0 },
        },
      })
    )
  ),

  // --- features ---
  http.get(
    '/admin/features',
    admin(({ request }) => paged(request, features))
  ),
  http.patch(
    '/admin/features/:key',
    admin(async ({ request, params: route }) => {
      const feature = features.find((f) => f.key === route.key);
      if (!feature) return fail(404, 'FEATURE_NOT_FOUND');
      const body = (await request.json()) as { enabled?: boolean; config?: unknown };
      if (body.enabled === undefined && body.config === undefined) return fail(400, 'VALIDATION_ERROR');
      Object.assign(feature, body, { updatedAt: now() });
      record('feature.update', 'feature', feature.key, body);
      return HttpResponse.json({ feature });
    })
  ),
  http.get(
    '/admin/audit-log',
    admin(({ request }) => {
      const q = params(request);
      return paged(
        request,
        audit.filter(
          (a) =>
            (!q.get('action') || a.action === q.get('action')) &&
            (!q.get('targetType') || a.targetType === q.get('targetType')) &&
            (!q.get('targetId') || a.targetId === q.get('targetId'))
        )
      );
    })
  ),

  // --- users ---
  http.get(
    '/admin/users',
    admin(({ request }) => {
      const q = params(request);
      const verified = bool(q.get('emailVerified'));
      const suspended = bool(q.get('isSuspended'));
      const hasParticipant = bool(q.get('hasParticipant'));
      return paged(
        request,
        users.filter(
          (u) =>
            includes(u.email, q.get('email')) &&
            (verified === undefined || u.emailVerified === verified) &&
            (suspended === undefined || u.isSuspended === suspended) &&
            (hasParticipant === undefined || !!u.participant === hasParticipant) &&
            (!q.get('department') || u.participant?.department === q.get('department')) &&
            (!q.get('gender') || u.participant?.gender === q.get('gender')) &&
            includes(u.participant?.firstName, q.get('firstName')) &&
            includes(u.participant?.lastName, q.get('lastName'))
        )
      );
    })
  ),
  http.get(
    '/admin/users/:id',
    admin(({ params: route }) => {
      const user = userById(route.id as string);
      if (!user) return fail(404, 'USER_NOT_FOUND');
      const mine = matches.filter((m) => m.participantAId === user.id || m.participantBId === user.id);
      return HttpResponse.json({
        user: {
          ...user,
          participant: user.participant && {
            ...user.participant,
            matchA: mine.filter((m) => m.participantAId === user.id),
            matchB: mine.filter((m) => m.participantBId === user.id),
          },
          refreshTokens: [
            {
              deviceId: 'mock-device',
              userAgent: navigator.userAgent,
              createdAt: ago(2),
              expiresAt: ago(-24 * 7),
            },
          ],
        },
      });
    })
  ),
  ...(
    [
      [
        'suspend',
        (u: MockUser, body: { reason?: string }) => {
          if (!body.reason?.trim()) return fail(400, 'VALIDATION_ERROR');
          if (u.isSuspended) return fail(409, 'ALREADY_SUSPENDED');
          Object.assign(u, { isSuspended: true, suspendedAt: now(), suspendReason: body.reason.trim() });
          return null;
        },
      ],
      [
        'unsuspend',
        (u: MockUser) => {
          if (!u.isSuspended) return fail(409, 'NOT_SUSPENDED');
          Object.assign(u, { isSuspended: false, suspendedAt: null, suspendReason: null });
          return null;
        },
      ],
      [
        'unlock',
        (u: MockUser) => {
          Object.assign(u, { lockUntil: null, failedLoginCount: 0 });
          return null;
        },
      ],
      [
        'verify-email',
        (u: MockUser) => {
          if (u.emailVerified) return fail(409, 'EMAIL_ALREADY_VERIFIED');
          u.emailVerified = true;
          return null;
        },
      ],
      [
        'reset-nickname',
        (u: MockUser, body: { reason?: string }) => {
          if (!body.reason?.trim()) return fail(400, 'VALIDATION_ERROR');
          u.nickname = null;
          if (u.id === db.user.id) db.user = { ...db.user, nickname: null };
          return null;
        },
      ],
    ] as const
  ).map(([action, apply]) =>
    http.post(
      `/admin/users/:id/${action}`,
      admin(async ({ request, params: route }) => {
        const user = userById(route.id as string);
        if (!user) return fail(404, 'USER_NOT_FOUND');
        const body = (await request.json().catch(() => ({}))) as { reason?: string };
        const problem = apply(user, body);
        if (problem) return problem;
        record(`user.${action}`, 'user', user.id, body.reason ? { reason: body.reason } : null);
        return HttpResponse.json({ user });
      })
    )
  ),
  http.delete(
    '/admin/users/:id',
    admin(({ params: route }) => {
      const index = users.findIndex((u) => u.id === route.id);
      if (index < 0) return fail(404, 'USER_NOT_FOUND');
      const [user] = users.splice(index, 1);
      for (let i = matches.length - 1; i >= 0; i--)
        if (matches[i].participantAId === user.id || matches[i].participantBId === user.id)
          matches.splice(i, 1);
      record('user.delete', 'user', user.id, { email: user.email });
      return new HttpResponse(null, { status: 204 });
    })
  ),

  // --- matches ---
  http.get(
    '/admin/matches',
    admin(({ request }) => {
      const id = params(request).get('participantId');
      return paged(
        request,
        (params(request).get('ended') === 'true' ? endedMatches : matches)
          .filter((m) => !id || m.participantAId === id || m.participantBId === id)
          .map(presentMatch)
      );
    })
  ),
  http.get(
    '/admin/matches-with-score',
    admin(({ request }) => {
      const lowOnly = params(request).get('lowScore') === 'true';
      return paged(
        request,
        matches
          .filter((m) => !lowOnly || (m.score !== null && m.score < LOW_SCORE))
          .map((m) => ({
            id: m.id,
            participantA: side(m.participantAId),
            participantB: side(m.participantBId),
            score: m.score,
            lowScore: m.score !== null && m.score < LOW_SCORE,
            preset: isPresetPair(m.participantAId, m.participantBId),
            matchingRunId: m.matchingRunId,
            createdAt: m.createdAt,
          }))
          .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.id.localeCompare(b.id))
      );
    })
  ),
  http.get(
    '/admin/matches/:id',
    admin(({ params: route }) => {
      const match = [...matches, ...endedMatches].find((m) => m.id === route.id);
      return match ? HttpResponse.json({ match: presentMatch(match) }) : fail(404, 'MATCH_NOT_FOUND');
    })
  ),
  http.get(
    '/admin/matches/:id/messages',
    admin(({ request, params: route }) => {
      const match = [...matches, ...endedMatches].find((m) => m.id === route.id);
      return match ? paged(request, messagesOf(match)) : fail(404, 'MATCH_NOT_FOUND');
    })
  ),
  http.post(
    '/admin/matches',
    admin(async ({ request }) => {
      const { participantAId, participantBId } = (await request.json()) as {
        participantAId: string;
        participantBId: string;
      };
      if (participantAId === participantBId) return fail(400, 'SAME_PARTICIPANT');
      const a = userById(participantAId);
      const b = userById(participantBId);
      if (!a?.participant || !b?.participant) return fail(404, 'PARTICIPANT_NOT_FOUND');
      if (!eligible(a) || !eligible(b)) return fail(409, 'NOT_ELIGIBLE');
      if (isMatched(a.id) || isMatched(b.id)) return fail(409, 'ALREADY_MATCHED');
      if (wasPair(a.id, b.id)) return fail(409, 'PREVIOUSLY_MATCHED');
      const match: MockMatch = {
        id: `match-${matchId++}`,
        participantAId,
        participantBId,
        createdAt: now(),
        score: scoreOf(participantAId, participantBId),
        matchingRunId: null,
      };
      matches.push(match);
      record('match.create', 'match', match.id, { participantAId, participantBId });
      return HttpResponse.json({ match }, { status: 201 });
    })
  ),

  // --- match reports ---
  http.get(
    '/admin/reports',
    admin(({ request }) => {
      const q = params(request);
      return paged(
        request,
        matchReports
          .filter(
            (r) =>
              (!q.get('status') || r.status === q.get('status')) &&
              (!q.get('scope') || r.scope === q.get('scope')) &&
              (!q.get('matchId') || r.matchId === q.get('matchId'))
          )
          .map((r) => {
            const match = matches.find((m) => m.id === r.matchId);
            return {
              ...r,
              reporter: side(r.reporterId),
              match: match && {
                id: match.id,
                participantA: side(match.participantAId),
                participantB: side(match.participantBId),
              },
            };
          })
      );
    })
  ),
  http.patch(
    '/admin/reports/:id',
    admin(async ({ request, params: route }) => {
      const report = matchReports.find((r) => r.id === route.id);
      if (!report) return fail(404, 'REPORT_NOT_FOUND');
      const body = (await request.json()) as { status?: ReportStatus; adminNote?: string };
      Object.assign(report, body, body.status && body.status !== 'OPEN' ? { resolvedAt: now() } : {});
      record('report.update', 'report', report.id, body);
      return HttpResponse.json({ report });
    })
  ),

  http.post(
    '/admin/reports/:id/actions',
    admin(async ({ request, params: route }) => {
      const report = matchReports.find((r) => r.id === route.id);
      if (!report) return fail(404, 'REPORT_NOT_FOUND');
      const match = matches.find((m) => m.id === report.matchId)!;
      const target = report.reporterId === match.participantAId ? match.participantBId : match.participantAId;
      return actOnReport(request, report, target, ['SUSPEND'], 'report');
    })
  ),

  // --- matching ---
  http.get(
    '/admin/matching/presets',
    admin(() => {
      const view = (id: string) => {
        const user = userById(id)!;
        return {
          userId: id,
          firstName: user.participant!.firstName,
          lastName: user.participant!.lastName,
          department: user.participant!.department,
          email: user.email,
          eligible: eligible(user),
        };
      };
      return HttpResponse.json({
        presets: presets.map(({ participantAId, participantBId, ...preset }) => ({
          ...preset,
          participantA: view(participantAId),
          participantB: view(participantBId),
        })),
      });
    })
  ),
  http.post(
    '/admin/matching/presets',
    admin(async ({ request }) => {
      const { participantAId, participantBId } = (await request.json()) as {
        participantAId: string;
        participantBId: string;
      };
      if (participantAId === participantBId) return fail(400, 'SAME_PARTICIPANT');
      if (getPhase() !== 'REGISTRATION_OPEN' && getPhase() !== 'REGISTRATION_CLOSED')
        return fail(400, 'PHASE_NOT_OPEN');
      if (matches.length) return fail(409, 'MATCHING_ALREADY_DONE');
      const a = userById(participantAId);
      const b = userById(participantBId);
      if (!a?.participant || !b?.participant) return fail(404, 'PARTICIPANT_NOT_FOUND');
      if (!eligible(a) || !eligible(b)) return fail(409, 'NOT_ELIGIBLE');
      const ids = [participantAId, participantBId];
      if (presets.some((p) => ids.includes(p.participantAId) || ids.includes(p.participantBId)))
        return fail(409, 'ALREADY_PRESET');
      const preset = {
        id: `preset-${presetId++}`,
        participantAId,
        participantBId,
        createdBy: actor.email,
        createdAt: now(),
      };
      presets.push(preset);
      record('matching.preset.create', 'matchingPreset', preset.id, { participantAId, participantBId });
      return HttpResponse.json({ preset }, { status: 201 });
    })
  ),
  http.delete(
    '/admin/matching/presets/:id',
    admin(({ params: route }) => {
      const index = presets.findIndex((p) => p.id === route.id);
      if (index < 0) return fail(404, 'PRESET_NOT_FOUND');
      const [preset] = presets.splice(index, 1);
      record('matching.preset.delete', 'matchingPreset', preset.id, {
        participantAId: preset.participantAId,
        participantBId: preset.participantBId,
      });
      return HttpResponse.json({ id: preset.id, deleted: true });
    })
  ),
  http.get(
    '/admin/matching/preview/latest',
    admin(() =>
      latestPreview ? HttpResponse.json({ preview: latestPreview }) : fail(404, 'PREVIEW_NOT_FOUND')
    )
  ),
  http.get(
    '/admin/matching/preview',
    admin(async () => {
      // Like the backend: one at a time, and it takes a moment.
      if (previewRunning) return fail(409, 'PREVIEW_RUNNING');
      previewRunning = true;
      await new Promise((resolve) => setTimeout(resolve, 600));
      previewRunning = false;
      const { pool, presetPairs, pairs, solo, skippedPresetIds } = matchingPlan();
      const totals = pairs.map(([a, b]) => scoreOf(a.id, b.id));
      const round = (n: number) => Math.round(n * 1000) / 1000;
      const summary = {
        eligibleCount: pool.length,
        pairCount: pairs.length,
        solo: solo && soloOf(solo),
        suggestedPair:
          solo && pairs.length
            ? { participantAId: pairs[0][0].id, participantBId: pairs[0][1].id, score: 12.5 }
            : null,
        score: totals.length
          ? {
              average: round(totals.reduce((x, y) => x + y, 0) / totals.length),
              min: round(Math.min(...totals)),
              max: round(Math.max(...totals)),
            }
          : null,
        zeroCommonHobbyPairs: totals.filter((t) => t < 10).length,
        lowScorePairs: totals.filter((t) => t < LOW_SCORE).length,
        presetPairCount: presetPairs.length,
        skippedPresetIds,
      };
      const name = (u: MockUser) => ({
        userId: u.id,
        firstName: u.participant!.firstName,
        lastName: u.participant!.lastName,
      });
      const stored = {
        ...summary,
        previewId: `preview-${previewId++}`,
        createdAt: now(),
      };
      latestPreview = {
        ...stored,
        createdBy: actor.email,
        pairs: pairs
          .map(([a, b], i) => ({
            participantA: name(a),
            participantB: name(b),
            score: totals[i],
            commonHobbies: a.participant!.interests.filter((key) => b.participant!.interests.includes(key)),
            lowScore: totals[i] < LOW_SCORE,
            preset: i < presetPairs.length,
          }))
          .sort((x, y) => y.score - x.score),
      };
      return HttpResponse.json({ preview: stored });
    })
  ),
  http.post(
    '/admin/matching/run',
    admin(() => {
      if (getPhase() !== 'REGISTRATION_CLOSED') return fail(400, 'PHASE_NOT_OPEN');
      if (matches.length) return fail(409, 'MATCHING_ALREADY_DONE', 'Matching has already been run.');
      const plan = matchingPlan();
      if (plan.pool.length < 2) return fail(409, 'NOT_ENOUGH_PARTICIPANTS');
      const matchingRunId = `run-${matchingRun++}`;
      const seed = 123456789;
      for (const [a, b] of plan.pairs)
        matches.push({
          id: `match-${matchId++}`,
          participantAId: a.id,
          participantBId: b.id,
          createdAt: now(),
          score: scoreOf(a.id, b.id),
          matchingRunId,
        });
      const pairCount = plan.pairs.length;
      const solo = plan.solo && soloOf(plan.solo);
      const presetPairCount = plan.presetPairs.length;
      const { skippedPresetIds } = plan;
      record('matching.run', 'matching', matchingRunId, {
        pairCount,
        soloUserId: solo?.userId ?? null,
        matchingRunId,
        seed,
        presetPairCount,
        skippedPresetIds,
      });
      return HttpResponse.json({
        result: {
          pairCount,
          solo,
          notified: pairCount * 2,
          matchingRunId,
          seed,
          presetPairCount,
          skippedPresetIds,
        },
      });
    })
  ),
  http.post(
    '/admin/matching/reset',
    admin(async ({ request }) => {
      const { confirmation } = (await request.json()) as { confirmation?: string };
      if (confirmation?.trim() !== 'Eşleşmeleri sil') return fail(400, 'CONFIRMATION_REQUIRED');
      if (getPhase() !== 'REGISTRATION_CLOSED') return fail(400, 'PHASE_NOT_OPEN');
      const result = { deletedMatches: matches.length, discardedRuns: matches.length ? 1 : 0 };
      matches.length = 0;
      record('matching.reset', 'matching', null, result);
      return HttpResponse.json({ result });
    })
  ),
  http.get(
    '/admin/matching/unmatched',
    admin(({ request }) =>
      paged(
        request,
        users
          .filter((u) => eligible(u) && !isMatched(u.id))
          .map((u) => ({
            userId: u.id,
            firstName: u.participant!.firstName,
            lastName: u.participant!.lastName,
            department: u.participant!.department,
            interests: u.participant!.interests,
            user: { email: u.email },
          }))
      )
    )
  ),

  // --- discovery questions (the same list the app shows) ---
  http.get(
    '/admin/questions',
    admin(({ request }) => {
      const active = bool(params(request).get('isActive'));
      return paged(
        request,
        db.questions
          .map((q) => ({
            ...q,
            isActive: (q as { isActive?: boolean }).isActive ?? true,
            _count: { answers: q.id.length * 3 },
          }))
          .filter((q) => active === undefined || q.isActive === active)
      );
    })
  ),
  http.post(
    '/admin/questions',
    admin(async ({ request }) => {
      const { text } = (await request.json()) as { text?: string };
      if (!text?.trim() || text.length > 255) return fail(400, 'VALIDATION_ERROR');
      const question = {
        id: `q${db.questions.length + 1}`,
        text: text.trim(),
        type: 'TEXT' as const,
        createdAt: now(),
        isActive: true,
      };
      db.questions.push(question);
      record('question.create', 'question', question.id);
      return HttpResponse.json({ question }, { status: 201 });
    })
  ),
  http.patch(
    '/admin/questions/:id',
    admin(async ({ request, params: route }) => {
      const question = db.questions.find((q) => q.id === route.id);
      if (!question) return fail(404, 'QUESTION_NOT_FOUND');
      Object.assign(question, (await request.json()) as object);
      record('question.update', 'question', question.id);
      return HttpResponse.json({ question });
    })
  ),

  // --- game topics and words ---
  http.get(
    '/admin/games/topics',
    admin(({ request }) => {
      const active = bool(params(request).get('isActive'));
      return paged(
        request,
        topics.filter((t) => active === undefined || t.isActive === active).map(presentTopic)
      );
    })
  ),
  http.post(
    '/admin/games/topics',
    admin(async ({ request }) => {
      const body = (await request.json()) as WordsBody & { name?: string };
      if (!body.name?.trim()) return fail(400, 'VALIDATION_ERROR');
      if (topics.some((t) => t.name.toLocaleLowerCase('tr') === body.name!.trim().toLocaleLowerCase('tr')))
        return fail(409, 'TOPIC_EXISTS');
      const topic: Topic = {
        id: `topic-${topicId++}`,
        name: body.name.trim(),
        isActive: true,
        createdAt: now(),
        words: [],
        aliases: new Map(),
      };
      const result = insertWords(topic, body);
      topics.push(topic);
      record('game.topic.create', 'game-topic', topic.id);
      return HttpResponse.json({ topic: presentTopic(topic), ...result }, { status: 201 });
    })
  ),
  http.patch(
    '/admin/games/topics/:id',
    admin(async ({ request, params: route }) => {
      const topic = topics.find((t) => t.id === route.id);
      if (!topic) return fail(404, 'TOPIC_NOT_FOUND');
      Object.assign(topic, (await request.json()) as object);
      record('game.topic.update', 'game-topic', topic.id);
      return HttpResponse.json({ topic: presentTopic(topic) });
    })
  ),
  http.get(
    '/admin/games/topics/:id/words',
    admin(({ request, params: route }) => {
      const topic = topics.find((t) => t.id === route.id);
      return topic
        ? paged(
            request,
            [...topic.words]
              .sort((a, b) => a.localeCompare(b, 'tr'))
              .map((word) => ({
                word,
                normalized: word.toLocaleLowerCase('tr'),
                aliases: [...topic.aliases].filter(([, answers]) => answers.includes(word)).map(([a]) => a),
              }))
          )
        : fail(404, 'TOPIC_NOT_FOUND');
    })
  ),
  http.post(
    '/admin/games/topics/:id/words',
    admin(async ({ request, params: route }) => {
      const topic = topics.find((t) => t.id === route.id);
      if (!topic) return fail(404, 'TOPIC_NOT_FOUND');
      const result = insertWords(topic, (await request.json()) as WordsBody);
      record('game.topic.words.add', 'game-topic', topic.id, result);
      return HttpResponse.json({ result });
    })
  ),
  http.delete(
    '/admin/games/topics/:id/words',
    admin(async ({ request, params: route }) => {
      const topic = topics.find((t) => t.id === route.id);
      if (!topic) return fail(404, 'TOPIC_NOT_FOUND');
      const result = removeWords(topic, (await request.json()) as WordsBody);
      record('game.topic.words.remove', 'game-topic', topic.id, result);
      return HttpResponse.json({ result });
    })
  ),

  // --- game records ---
  http.get(
    '/admin/games/word-race',
    admin(({ request }) => {
      const q = params(request);
      return paged(
        request,
        allWordRaceGames().filter(
          (g) =>
            (!q.get('userId') || g.playerAId === q.get('userId') || g.playerBId === q.get('userId')) &&
            (!q.get('status') || g.status === q.get('status'))
        )
      );
    })
  ),
  http.get(
    '/admin/games/word-race/:id',
    admin(({ params: route }) => {
      const game = allWordRaceGames().find((g) => g.id === route.id);
      return game ? HttpResponse.json({ game: { ...game, moves: [] } }) : fail(404, 'NOT_FOUND');
    })
  ),
  http.get(
    '/admin/games/draw-guess',
    admin(({ request }) => {
      const q = new URL(request.url).searchParams;
      const userId = q.get('userId');
      return paged(
        request,
        allDrawGuesses().filter(
          (row) =>
            (!userId || row.artistId === userId || row.guesserId === userId) &&
            (!q.get('matchId') || row.matchId === q.get('matchId'))
        )
      );
    })
  ),
  http.get(
    '/admin/games/draw-guess/:id',
    admin(({ params: route }) => {
      const item = allDrawGuesses().find((row) => row.id === route.id);
      return item ? HttpResponse.json({ item }) : fail(404, 'DRAWING_NOT_FOUND');
    })
  ),

  // --- content reports (shared with POST /reports) ---
  http.get(
    '/admin/content-reports',
    admin(({ request }) => {
      const q = params(request);
      return paged(
        request,
        contentReports.filter(
          (r) =>
            (!q.get('status') || r.status === q.get('status')) &&
            (!q.get('targetType') || q.get('targetType')!.split(',').includes(r.targetType)) &&
            (!q.get('targetUserId') || r.targetUserId === q.get('targetUserId'))
        )
      );
    })
  ),
  http.patch(
    '/admin/content-reports/:id',
    admin(async ({ request, params: route }) => {
      const report = contentReports.find((r) => r.id === route.id);
      if (!report) return fail(404, 'REPORT_NOT_FOUND');
      const body = (await request.json()) as { status?: ReportStatus; adminNote?: string };
      Object.assign(report, body, body.status && body.status !== 'OPEN' ? { resolvedAt: now() } : {});
      record('content-report.update', 'content-report', report.id, body);
      return HttpResponse.json({ report });
    })
  ),

  http.post(
    '/admin/content-reports/:id/actions',
    admin(async ({ request, params: route }) => {
      const report = contentReports.find((r) => r.id === route.id);
      if (!report) return fail(404, 'REPORT_NOT_FOUND');
      const allowed = report.targetType.endsWith('NICKNAME') ? ['RESET_NICKNAME', 'SUSPEND'] : ['SUSPEND'];
      return actOnReport(request, report, report.targetUserId, allowed, 'content-report');
    })
  ),

  // --- announcements ---
  http.post(
    '/admin/announcements',
    admin(async ({ request }) => {
      const body = (await request.json()) as Partial<MockAnnouncement> & {
        publishAt?: string | null;
        dryRun?: boolean;
      };
      const problem = validateAnnouncement(body, false);
      if (problem) return problem;
      if (body.dryRun)
        return HttpResponse.json({ preview: { recipientCount: AUDIENCE_SIZE[body.audience!] } });
      const scheduled = !!body.publishAt && Date.parse(body.publishAt) > Date.now();
      const announcement: MockAnnouncement = {
        id: `ann-${announcementId++}`,
        title: body.title!.trim(),
        body: body.body!.trim(),
        url: body.url ?? null,
        channels: body.channels ?? { inApp: true, push: false, email: false },
        audience: body.audience!,
        status: scheduled ? 'SCHEDULED' : 'PUBLISHED',
        publishAt: body.publishAt ?? now(),
        publishedAt: scheduled ? null : now(),
        createdBy: ADMIN_EMAIL,
        createdAt: now(),
        updatedAt: now(),
        recipientCount: scheduled ? null : AUDIENCE_SIZE[body.audience!],
      };
      announcements.unshift(announcement);
      record('announcement.create', 'announcement', announcement.id);
      return HttpResponse.json({ announcement }, { status: 201 });
    })
  ),
  http.get(
    '/admin/announcements',
    admin(({ request }) => {
      const status = params(request).get('status');
      return paged(
        request,
        announcements.filter((a) => !status || a.status === status)
      );
    })
  ),
  http.get(
    '/admin/announcements/:id',
    admin(({ params: route }) => {
      const announcement = announcements.find((a) => a.id === route.id);
      return announcement ? HttpResponse.json({ announcement }) : fail(404, 'ANNOUNCEMENT_NOT_FOUND');
    })
  ),
  http.patch(
    '/admin/announcements/:id',
    admin(async ({ request, params: route }) => {
      const announcement = announcements.find((a) => a.id === route.id);
      if (!announcement) return fail(404, 'ANNOUNCEMENT_NOT_FOUND');
      if (announcement.status !== 'SCHEDULED') return fail(409, 'ANNOUNCEMENT_NOT_EDITABLE');
      const body = (await request.json()) as Partial<MockAnnouncement>;
      const problem = validateAnnouncement(body, true);
      if (problem) return problem;
      Object.assign(announcement, body, { updatedAt: now() });
      record('announcement.update', 'announcement', announcement.id);
      return HttpResponse.json({ announcement });
    })
  ),
  ...(['cancel', 'archive'] as const).map((to) =>
    http.post(
      `/admin/announcements/:id/${to}`,
      admin(({ params: route }) => {
        const announcement = announcements.find((a) => a.id === route.id);
        if (!announcement) return fail(404, 'ANNOUNCEMENT_NOT_FOUND');
        if (
          (to === 'cancel' && announcement.status !== 'SCHEDULED') ||
          (to === 'archive' && announcement.status !== 'PUBLISHED')
        )
          return fail(409, 'ANNOUNCEMENT_NOT_EDITABLE');
        announcement.status = to === 'cancel' ? 'CANCELLED' : 'ARCHIVED';
        announcement.updatedAt = now();
        record(`announcement.${to}`, 'announcement', announcement.id);
        return HttpResponse.json({ announcement });
      })
    )
  ),

  // --- bulk mail ---
  http.post(
    '/admin/emails',
    admin(async ({ request }) => {
      const body = (await request.json()) as { type?: string; audience?: Audience; dryRun?: boolean };
      if (!body.type) return fail(400, 'VALIDATION_ERROR');
      if (body.type === 'UNANSWERED_QUESTIONS_REMINDER' && body.audience)
        return fail(400, 'VALIDATION_ERROR');
      const recipientCount =
        body.type === 'UNANSWERED_QUESTIONS_REMINDER' ? 11 : AUDIENCE_SIZE[body.audience ?? 'VERIFIED'];
      if (!body.dryRun) record('email.send', 'email', body.type, { audience: body.audience, recipientCount });
      return HttpResponse.json(
        { result: { type: body.type, audience: body.audience, recipientCount, queued: !body.dryRun } },
        { status: body.dryRun ? 200 : 202 }
      );
    })
  ),

  // --- inactive people ---
  http.get(
    '/admin/inactivity',
    admin(({ request }) => {
      const seenWithinDays = Number(params(request).get('seenWithinDays') ?? 5);
      if (!validSeenWithinDays(seenWithinDays)) return fail(400, 'VALIDATION_ERROR');
      return HttpResponse.json(assessInactivity(seenWithinDays));
    })
  ),
  http.post(
    '/admin/inactivity/warnings',
    admin(async ({ request }) => {
      const {
        seenWithinDays = 5,
        deadline,
        dryRun = false,
        ...unknown
      } = (await request.json()) as { seenWithinDays?: number; deadline?: string; dryRun?: boolean };
      if (
        !validSeenWithinDays(seenWithinDays) ||
        !/(Z|[+-]\d{2}:\d{2})$/.test(deadline ?? '') ||
        !(Date.parse(deadline!) > Date.now()) ||
        Object.keys(unknown).length
      )
        return fail(400, 'VALIDATION_ERROR');
      if (!['MATCHED_PHASE', 'DELIVERY_AND_CHAT_PHASE'].includes(getPhase()))
        return fail(400, 'PHASE_NOT_OPEN');
      const { users: inactive, summary } = assessInactivity(seenWithinDays);
      const recipients = inactive.filter((r) => !r.warnedAt);
      const result = {
        seenWithinDays,
        deadline: new Date(deadline!).toISOString(),
        alreadyWarned: summary.alreadyWarned,
        recipientCount: recipients.length,
      };
      if (dryRun) return HttpResponse.json({ result: { ...result, batchId: null, queued: false } });
      if (!recipients.length) return fail(409, 'NO_RECIPIENTS');
      for (const r of recipients) inactivityWarnings.set(`${r.matchId}:${r.userId}`, now());
      const batchId = crypto.randomUUID();
      record('inactivity.warn', 'email', null, {
        batchId,
        seenWithinDays,
        deadline: result.deadline,
        recipientCount: recipients.length,
      });
      return HttpResponse.json({ result: { ...result, batchId, queued: true } }, { status: 202 });
    })
  ),

  http.post(
    '/admin/inactivity/rematch',
    admin(async ({ request }) => {
      const {
        seenWithinDays = 5,
        dryRun = false,
        confirmation,
        ...unknown
      } = (await request.json()) as { seenWithinDays?: number; dryRun?: boolean; confirmation?: string };
      if (!validSeenWithinDays(seenWithinDays) || Object.keys(unknown).length)
        return fail(400, 'VALIDATION_ERROR');
      if (!dryRun && confirmation?.trim() !== 'Yeniden eşleştir') return fail(400, 'CONFIRMATION_REQUIRED');
      if (!['MATCHED_PHASE', 'DELIVERY_AND_CHAT_PHASE'].includes(getPhase()))
        return fail(400, 'PHASE_NOT_OPEN');
      const { ended, pairs, ...plan } = rematchPlan(seenWithinDays);
      const summary = {
        endedMatchCount: ended.length,
        newMatchCount: pairs.length,
        changedUserCount: 2 * pairs.length,
      };
      const result = { seenWithinDays, evaluatedAt: now(), summary, ...plan };
      if (dryRun)
        return HttpResponse.json({
          result: { ...result, done: false, matchingRunId: null, mailQueued: 0, pushQueued: 0 },
        });
      if (!pairs.length) return fail(409, 'NOTHING_TO_REMATCH');
      const matchingRunId = `run-${matchingRun++}`;
      for (const match of ended) {
        matches.splice(matches.indexOf(match), 1);
        endedMatches.unshift({ ...match, endedAt: now() });
      }
      for (const { participantA, participantB, score } of pairs)
        matches.push({
          id: `match-${matchId++}`,
          participantAId: participantA.userId,
          participantBId: participantB.userId,
          createdAt: now(),
          score,
          matchingRunId,
        });
      record('matching.rematch', 'matching', matchingRunId, {
        seenWithinDays,
        endedMatchIds: ended.map((m) => m.id),
        inactivePairCount: plan.inactivePairs.length,
        activePairCount: plan.activePairs.length,
      });
      const queued = summary.changedUserCount;
      return HttpResponse.json({
        result: { ...result, done: true, matchingRunId, mailQueued: queued, pushQueued: queued },
      });
    })
  ),

  // --- settings and phase ---
  http.get(
    '/admin/settings',
    admin(() => HttpResponse.json({ settings: presentSettings() }))
  ),
  http.patch(
    '/admin/settings',
    admin(async ({ request }) => {
      const patch = (await request.json()) as Partial<typeof settings>;
      const merged = { ...settings, ...patch };
      if (!(
        Date.parse(merged.registrationDeadline) <= Date.parse(merged.matchingDate) &&
        Date.parse(merged.matchingDate) <= Date.parse(merged.revealDate) &&
        (!merged.eventEndDate || Date.parse(merged.revealDate) <= Date.parse(merged.eventEndDate))
      ))
        return fail(400, 'INVALID_DATES');
      Object.assign(settings, patch, { updatedAt: now() });
      record('settings.update', 'settings', null, patch);
      return HttpResponse.json({ settings: presentSettings() });
    })
  ),
  http.post(
    '/admin/phase',
    admin(async ({ request }) => {
      const { to, confirmation, force } = (await request.json()) as {
        to: AppState;
        confirmation: string;
        force?: boolean;
      };
      if (confirmation?.trim() !== 'Sonraki faza geç') return fail(400, 'CONFIRMATION_REQUIRED');
      const from = getPhase();
      const next = PHASES[PHASES.indexOf(from) + 1];
      if (to === from || (!force && to !== next)) return fail(409, 'INVALID_PHASE_TRANSITION');
      if (to === 'MATCHED_PHASE' && matches.length === 0) return fail(409, 'MATCHING_NOT_DONE');
      setPhase(to);
      settings.updatedAt = now();
      record('phase.change', 'settings', null, { from, to, force: !!force });
      return HttpResponse.json({ settings: presentSettings() });
    })
  ),

  // --- statistics ---
  http.get(
    '/admin/statistics',
    admin(({ request }) => {
      const q = params(request);
      const suspended = bool(q.get('isSuspended'));
      const pool = users.filter(
        (u) =>
          u.emailVerified &&
          u.participant &&
          (!q.get('department') || u.participant.department === q.get('department')) &&
          (!q.get('gender') || u.participant.gender === q.get('gender')) &&
          (suspended === undefined || u.isSuspended === suspended)
      );
      const total = pool.length || 1;
      const count = (gender: Gender) => pool.filter((u) => u.participant!.gender === gender).length;
      const share = (n: number) => ({ count: n, percentage: (n / total) * 100 });
      return HttpResponse.json({
        statistics: {
          totalParticipants: pool.length,
          male: share(count('MALE')),
          female: share(count('FEMALE')),
          other: share(count('OTHER')),
          interestAreas: tally(pool.flatMap((u) => u.participant!.interests)).map(([area, n]) => ({
            area,
            ...share(n),
          })),
          testAnswerStatistics: QUESTIONS.map((_, q) => ({
            questionOrder: `test${q + 1}`,
            answers: tally(pool.map((u) => String(u.participant!.answers[q]))).map(([answer, n]) => ({
              answer,
              ...share(n),
            })),
          })),
          entryYears: tally(pool.flatMap((u) => entryYearOf(u.email) ?? []).map(String))
            .map(([year, n]) => ({ year: Number(year), ...share(n) }))
            .sort((a, b) => b.year - a.year),
          nonStudent: share(pool.filter((u) => entryYearOf(u.email) === null).length),
        },
      });
    })
  ),
];
