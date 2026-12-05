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
  matchSignature: string | null;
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
  participantA: MatchSide;
  participantB: MatchSide;
  _count?: { messages: number; reports: number };
}

export interface BlendMatch {
  id: string;
  participantA: MatchSide;
  participantB: MatchSide;
  blend: number;
}

export interface AdminMessage {
  id: string;
  matchId: string;
  senderId: string;
  content: string;
  createdAt: string;
}

export type ReportStatus = 'OPEN' | 'RESOLVED' | 'DISMISSED';

export interface MatchReport {
  id: string;
  matchId: string;
  reporterId: string;
  scope: 'CHAT' | 'QUESTIONS';
  description: string | null;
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

export interface MatchingPreview {
  eligibleCount: number;
  pairCount: number;
  solo: unknown;
  nicheCodes: unknown;
  blend: { average: number; min: number; max: number } | null;
}

export interface UnmatchedParticipant {
  userId: string;
  firstName: string;
  lastName: string;
  department: Department;
  matchSignature: string | null;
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
  wordCount: number;
}

export interface TopicWord {
  word: string;
  normalized: string;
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
  interestAreas: { area: string; count: number; percentage: number }[];
  testAnswerStatistics: {
    questionOrder: string;
    answers: { answer: string; count: number; percentage: number }[];
  }[];
}
