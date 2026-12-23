/**
 * Shapes of the admin API (`/admin/*`). Lists answer `{ items, pagination }`, single records
 * `{ <name>: ... }`. Dates are ISO strings. Only the fields the panel shows are typed; the
 * raw record is always available in the "JSON" view.
 */
import type { AppState, Department, Gender } from '../api/types';

export interface Paged<T> {
  items: T[];
  pagination: { page: number; pageSize: number; total: number };
}

export interface Overview {
  phase: AppState | null;
  users: { total: number; verified: number; unverified: number; suspended: number; locked: number };
  participants: { total: number; eligible: number };
  matches: { total: number; unmatchedEligible: number };
  reports: { open: number };
  messages: { total: number };
  mailQueue: Record<string, number> | null;
}

export interface FeatureState {
  key: string;
  description: string;
  enabled: boolean;
  config: unknown;
  updatedAt: string | null;
}

export interface AuditEntry {
  id: string;
  adminEmail: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: unknown;
  createdAt: string;
}

export interface AdminParticipant {
  firstName: string;
  lastName: string;
  gender: Gender;
  department: Department;
  /** 2026 survey (backend #12): 3–7 hobby keys. Empty for 2025 rows. */
  interests?: string[];
  /** 1-based options of questions 2–11. */
  answers?: number[];
  createdAt: string;
}

export interface AdminUser {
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
  participant: AdminParticipant | null;
}

interface MatchSide {
  userId: string;
  firstName: string;
  lastName: string;
  user?: { email: string };
}

export interface AdminMatch {
  id: string;
  participantAId: string;
  participantBId: string;
  createdAt?: string;
  /** Set when re-matching closed the match; the list has those only with `ended=true`. */
  endedAt?: string | null;
  /** Compatibility points (backend #13), admins only. Null for matches made before #13. */
  score?: number | null;
  matchingRunId?: string | null;
  participantA: MatchSide;
  participantB: MatchSide;
  _count?: { messages: number; reports: number };
}

/** `GET /admin/matches-with-score`: highest score first, unscored matches last. */
export interface ScoredMatch {
  id: string;
  participantA: MatchSide;
  participantB: MatchSide;
  /** 10 × shared hobbies + 6 × tag cosine + 3 × same answers: points, not a percentage. */
  score: number | null;
  /** Score below the backend's LOW_SCORE: a candidate for a manual fix (unless `preset`). */
  lowScore: boolean;
  /** Paired by the admin before matching (K-026): a low score here is expected, not a fix. */
  preset?: boolean;
  matchingRunId: string | null;
  createdAt: string;
}

/** `GET /admin/observers`: read-only admins. Names are null for users without a participant. */
export interface AdminObserver {
  userId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  /** True when the observer chose to stay out of matching. */
  matchingOptOut: boolean;
  /** Verified and not suspended: the observer can open the panel. */
  active: boolean;
  /** The admin email that granted it. */
  grantedBy: string;
  createdAt: string;
}

export interface AdminMessage {
  id: string;
  matchId: string;
  senderId: string;
  content: string;
  createdAt: string;
}

export type ReportStatus = 'OPEN' | 'RESOLVED' | 'DISMISSED';

export interface ReportedMessage {
  id: string;
  /** Participant id, like in the chat. */
  senderId: string;
  content: string;
  createdAt: string;
}

/** What can be done to the reported user from a report (`POST /admin/{reports,content-reports}/:id/actions`). */
export type ReportAction = 'RESET_NICKNAME' | 'SUSPEND';

/** Its answer: an open report comes back resolved. */
export interface ReportActionResult<T> {
  report: T;
  user: { id: string; isSuspended: boolean; nickname: string | null };
}

export interface MatchReport {
  id: string;
  matchId: string;
  reporterId: string;
  scope: 'CHAT' | 'QUESTIONS';
  description: string | null;
  /**
   * Copies of the reported chat messages, oldest first (backend #33). Empty for QUESTIONS and for
   * reports from before #33; missing on older backends.
   */
  reportedMessages?: ReportedMessage[];
  status: ReportStatus;
  adminNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
  reporter?: MatchSide;
  match?: { id: string; participantA: MatchSide; participantB: MatchSide };
}

export interface ContentReport {
  id: string;
  reporterUserId: string;
  targetType: string;
  targetId: string;
  targetUserId: string | null;
  reason: string;
  description: string | null;
  context: unknown;
  status: ReportStatus;
  adminNote: string | null;
  createdAt: string;
}

/** The participant left over when the pool is odd. */
export interface SoloParticipant {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
}

/**
 * `GET /admin/matching/preview` (backend #13): runs the algorithm on the current pool. Since K-025
 * every run is stored (`previewId`, `createdAt`); one runs at a time (409 PREVIEW_RUNNING).
 */
export interface MatchingPreview {
  previewId?: string;
  createdAt?: string;
  eligibleCount: number;
  pairCount: number;
  solo: SoloParticipant | null;
  /** The pair the solo participant would add the most score to, for a manual triad. */
  suggestedPair: { participantAId: string; participantBId: string; score: number } | null;
  /** Pair scores in points. */
  score: { average: number; min: number; max: number } | null;
  zeroCommonHobbyPairs: number;
  lowScorePairs: number;
  /** Pairs taken from the preset list (K-026); missing on older stored previews. */
  presetPairCount?: number;
  /** Presets left out because one side was not eligible; the other side was matched normally. */
  skippedPresetIds?: string[];
}

interface PreviewSide {
  userId: string;
  firstName: string | null;
  lastName: string | null;
}

/** One pair of a stored preview. */
export interface PreviewPair {
  participantA: PreviewSide;
  participantB: PreviewSide;
  score: number;
  /** Shared hobby keys. */
  commonHobbies: string[];
  lowScore: boolean;
  /** A preset pair (K-026). */
  preset?: boolean;
}

/** `GET /admin/matching/preview/latest`: the last stored preview, pairs by score (highest first). */
export interface StoredPreview extends MatchingPreview {
  previewId: string;
  createdAt: string;
  /** Admin (or observer) email that ran it. */
  createdBy: string;
  pairs: PreviewPair[];
}

/** `POST /admin/matching/run`. */
export interface MatchingRunResult {
  pairCount: number;
  solo: SoloParticipant | null;
  notified: number;
  matchingRunId: string;
  seed: number;
  presetPairCount?: number;
  skippedPresetIds?: string[];
}

/** One side of a preset pair. */
export interface PresetSide {
  userId: string;
  firstName: string;
  lastName: string;
  department: Department;
  email: string;
  /** False: cannot be matched now (unverified, suspended or an opted-out observer); skipped at matching. */
  eligible: boolean;
}

/** `GET /admin/matching/presets`: pairs the admin set before matching (K-026). */
export interface MatchingPreset {
  id: string;
  participantA: PresetSide;
  participantB: PresetSide;
  createdBy: string;
  createdAt: string;
}

/** `POST /admin/matching/reset`. */
export interface MatchingResetResult {
  deletedMatches: number;
  discardedRuns: number;
}

export interface UnmatchedParticipant {
  userId: string;
  firstName: string;
  lastName: string;
  department: Department;
  interests: string[];
  user: { email: string };
}

export interface AdminQuestion {
  id: string;
  text: string;
  isActive: boolean;
  createdAt: string;
  _count?: { answers: number };
}

export interface GameTopic {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  /** Answers only; their alternative spellings are in `aliasCount` (backend #36). */
  wordCount: number;
  aliasCount?: number;
}

export interface TopicWord {
  word: string;
  normalized: string;
  /** Other spellings that count as this answer (missing before backend #36). */
  aliases?: string[];
}

export type GameStatus = 'ACTIVE' | 'FINISHED' | 'ABORTED';

export interface AdminWordRaceGame {
  id: string;
  mode: 'MATCH' | 'RANDOM';
  status: GameStatus;
  topicName: string;
  playerAId: string;
  playerBId: string;
  winnerId: string | null;
  endReason: string | null;
  startedAt: string;
  endedAt: string | null;
  _count?: { moves: number };
}

/** A draw-guess drawing as the admin sees it (answer always visible). */
export interface AdminDrawGuess {
  id: string;
  matchId: string;
  artistId: string;
  guesserId: string;
  answer: string;
  drawing: unknown;
  guess: string | null;
  isCorrect: boolean | null;
  createdAt: string;
  guessedAt: string | null;
}

export type AnnouncementStatus = 'SCHEDULED' | 'PUBLISHED' | 'CANCELLED' | 'ARCHIVED';
export type Audience = 'ALL' | 'VERIFIED' | 'UNVERIFIED' | 'MATCHED' | 'UNMATCHED';

export interface AdminAnnouncement {
  id: string;
  title: string;
  body: string;
  url: string | null;
  channels: { inApp: boolean; push: boolean; email: boolean };
  audience: Audience;
  status: AnnouncementStatus;
  publishAt: string;
  publishedAt: string | null;
  createdAt: string;
  recipientCount?: number | null;
}

export interface Settings {
  currentState: AppState;
  registrationDeadline: string;
  matchingDate: string;
  revealDate: string;
  /** Optional end of the event (gift reminder 2 days before); null clears it. */
  eventEndDate?: string | null;
  updatedAt: string;
}

export interface Statistics {
  totalParticipants: number;
  male: { count: number; percentage: number };
  female: { count: number; percentage: number };
  other: { count: number; percentage: number };
  /** `area` is a hobby key (backend #12). */
  interestAreas: { area: string; count: number; percentage: number }[];
  /** `questionOrder` "test1".."test10" = questions 2–11; `answer` is the 1-based option as a string. */
  testAnswerStatistics: {
    questionOrder: string;
    answers: { answer: string; count: number; percentage: number }[];
  }[];
  /**
   * Verified participants by entry year from the email (`erdogar23@` → 2023), newest first;
   * years with no one are left out. Share of `totalParticipants`. Missing on older backends.
   */
  entryYears?: { year: number; count: number; percentage: number }[];
  /**
   * Addresses the entry year cannot be read from (staff, faculty, other formats) or with a year
   * in the future. Shown as "Veri yok": the backend calls it nonStudent, but it only means no year.
   */
  nonStudent?: { count: number; percentage: number };
}

/**
 * Why a matched person counts as inactive (backend K-031): no sign-in for `seenWithinDays` days,
 * or nothing done towards the partner since the match.
 */
export type InactivityReason = 'NOT_SEEN' | 'NO_ENGAGEMENT';

export interface InactiveUser {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  matchId: string;
  partnerId: string;
  matchCreatedAt: string;
  /** Last sign-in, also from before the match; null when there is no record of one at all. */
  lastSeenAt: string | null;
  reasons: InactivityReason[];
  partnerInactive: boolean;
  /** When the warning mail for this match was sent; one person gets one per match. */
  warnedAt: string | null;
}

/** `GET /admin/inactivity`. Preset pairs and suspended accounts are left out. */
export interface Inactivity {
  params: { seenWithinDays: number; evaluatedAt: string };
  summary: {
    evaluated: number;
    inactive: number;
    notSeenOnly: number;
    noEngagementOnly: number;
    both: number;
    neverSeen: number;
    pairs: { bothInactive: number; oneInactive: number };
    /** Days → people not seen for that long, whatever `seenWithinDays` is. */
    notSeenByDays: Record<string, number>;
    presetPairsSkipped: number;
    suspendedSkipped: number;
    alreadyWarned: number;
  };
  users: InactiveUser[];
}

/** `POST /admin/inactivity/warnings`; a dry run has no `batchId` and is not queued. */
export interface InactivityWarningResult {
  seenWithinDays: number;
  deadline: string;
  alreadyWarned: number;
  recipientCount: number;
  batchId: string | null;
  queued: boolean;
}

export interface RematchPerson {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
}

export interface RematchPair {
  participantA: RematchPerson;
  participantB: RematchPerson;
  score: number;
  lowScore: boolean;
}

/** `POST /admin/inactivity/rematch`; a dry run (`done: false`) is only the plan. */
export interface RematchResult {
  seenWithinDays: number;
  evaluatedAt: string;
  done: boolean;
  matchingRunId: string | null;
  mailQueued: number;
  pushQueued: number;
  summary: { endedMatchCount: number; newMatchCount: number; changedUserCount: number };
  inactivePairs: RematchPair[];
  activePairs: RematchPair[];
  /** Left as they are because of an odd number of people. */
  kept: {
    pairs: { matchId: string; inactive: RematchPerson; active: RematchPerson }[];
    /** `matchId` null: stays without a match; otherwise in the match with a suspended partner. */
    people: (RematchPerson & { matchId: string | null })[];
  };
  untouched: {
    bothInactivePairs: number;
    /** Inactive with an active partner, but never sent the warning mail. */
    notWarned: number;
    /** Warned, but the deadline in the mail has not passed yet. */
    deadlinePending: number;
    unmatchedNotSeen: number;
    presetPairs: number;
  };
}
