/**
 * Announcements and content reports, shared by the user-facing handlers here and the admin
 * mock (./admin.ts), so an announcement published from the admin panel shows up for users.
 */
import { http, HttpResponse, type HttpResponseResolver } from 'msw';
import { ACCESS_TOKEN, db } from './state';
import { wordRaceHistory } from './wordRace';

export type AnnouncementStatus = 'SCHEDULED' | 'PUBLISHED' | 'CANCELLED' | 'ARCHIVED';
export type Audience = 'ALL' | 'VERIFIED' | 'UNVERIFIED' | 'MATCHED' | 'UNMATCHED';

export interface MockAnnouncement {
  id: string;
  title: string;
  body: string;
  url: string | null;
  channels: { inApp: boolean; push: boolean; email: boolean };
  audience: Audience;
  status: AnnouncementStatus;
  publishAt: string;
  publishedAt: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  recipientCount: number | null;
}

const HOUR = 60 * 60 * 1000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();

const seed = (
  id: string,
  title: string,
  body: string,
  hoursAgo: number,
  url: string | null = null
): MockAnnouncement => ({
  id,
  title,
  body,
  url,
  channels: { inApp: true, push: true, email: false },
  audience: 'ALL',
  status: 'PUBLISHED',
  publishAt: ago(hoursAgo),
  publishedAt: ago(hoursAgo),
  createdBy: 'admin@itu.edu.tr',
  createdAt: ago(hoursAgo + 1),
  updatedAt: ago(hoursAgo),
  recipientCount: 1234,
});

export const announcements: MockAnnouncement[] = [
  seed(
    'ann-3',
    'Kelime yarışı açıldı 🎁',
    "Match'inle ya da bir yabancıyla kelime yarışı oynayabilirsin.\nAna sayfadaki Oyunlar kartından başla!",
    3,
    '/games/word-race'
  ),
  seed(
    'ann-2',
    'Hediye teslim günü',
    'Hediyeler 20 Aralık Cuma günü, 12.00–16.00 arası MED önünde teslim alınacak.',
    50
  ),
  seed(
    'ann-1',
    'Kayıtlar başladı',
    'ITU Secret Santa kayıtları açıldı. Arkadaşlarına haber vermeyi unutma!',
    400
  ),
];

/** Published, in-app announcements as a user sees them (audience filter skipped in the mock). */
export const visibleAnnouncements = () =>
  announcements
    .filter((a) => a.status === 'PUBLISHED' && a.channels.inApp && a.publishedAt)
    .sort((a, b) => Date.parse(b.publishedAt!) - Date.parse(a.publishedAt!));

export type ReportStatus = 'OPEN' | 'RESOLVED' | 'DISMISSED';
export interface MockContentReport {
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
  resolvedAt: string | null;
}

export const contentReports: MockContentReport[] = [
  {
    id: 'crep-1',
    reporterUserId: 'user-17',
    targetType: 'NICKNAME',
    targetId: 'user-42',
    targetUserId: 'user-42',
    reason: 'REAL_NAME',
    description: 'Takma ad olarak tam adını yazmış.',
    context: { nickname: 'ayse.demir' },
    status: 'OPEN',
    adminNote: null,
    createdAt: ago(5),
    resolvedAt: null,
  },
  {
    id: 'crep-2',
    reporterUserId: 'user-17',
    targetType: 'WORD_RACE_NICKNAME',
    targetId: 'mock-game-0',
    targetUserId: 'user-41',
    reason: 'OFFENSIVE',
    description: null,
    context: {
      nickname: 'oyuncu40',
      gameId: 'mock-game-0',
      topic: 'Meyveler',
      opponentId: 'user-41',
      reporterId: 'user-17',
      reporterNickname: 'oyuncu16',
    },
    status: 'OPEN',
    adminNote: null,
    createdAt: ago(3),
    resolvedAt: null,
  },
];

const REPORT_REASONS = ['REAL_NAME', 'OFFENSIVE', 'SPAM', 'CHEATING', 'OTHER'];
const REPORT_TARGETS = ['NICKNAME', 'WORD_RACE_GAME', 'WORD_RACE_NICKNAME', 'DRAW_GUESS'];

const fail = (status: number, error: string, message: string) =>
  HttpResponse.json({ error, message }, { status });

const authed =
  (resolver: HttpResponseResolver): HttpResponseResolver =>
  (info) =>
    info.request.headers.get('Authorization') === `Bearer ${ACCESS_TOKEN}`
      ? resolver(info)
      : fail(401, 'UNAUTHORIZED', 'Oturum bulunamadı');

let nextReport = 3;
/** A seeded admin-panel user, so the report can be acted on there. */
const MOCK_STRANGER_ID = 'user-42';

export const contentHandlers = [
  http.get(
    '/announcements',
    authed(({ request }) => {
      const params = new URL(request.url).searchParams;
      const page = Math.max(1, Number(params.get('page') ?? 1));
      const pageSize = Math.min(200, Math.max(1, Number(params.get('pageSize') ?? 50)));
      const all = visibleAnnouncements();
      return HttpResponse.json({
        items: all
          .slice((page - 1) * pageSize, page * pageSize)
          .map(({ id, title, body, url, publishedAt }) => ({ id, title, body, url, publishedAt })),
        pagination: { page, pageSize, total: all.length },
      });
    })
  ),

  // Same checks as the backend: target exists, not yourself, one open report per target, 10/hour.
  http.post(
    '/reports',
    authed(async ({ request }) => {
      const body = (await request.json()) as {
        targetType?: string;
        targetId?: string;
        reason?: string;
        description?: string;
        context?: unknown;
      };
      if (!body.targetId || !body.reason || !REPORT_REASONS.includes(body.reason))
        return fail(400, 'VALIDATION_ERROR', 'Invalid report.');
      if ((body.description ?? '').length > 1000) return fail(400, 'VALIDATION_ERROR', 'Too long.');
      if (!body.targetType || !REPORT_TARGETS.includes(body.targetType))
        return fail(400, 'REPORT_TARGET_UNKNOWN', 'Unknown target type.');
      if (body.targetType === 'NICKNAME' && body.targetId === db.user.id)
        return fail(400, 'CANNOT_REPORT_SELF', 'You cannot report yourself.');
      const game = wordRaceHistory.find((g) => g.id === body.targetId);
      const aboutGame = body.targetType === 'WORD_RACE_GAME' || body.targetType === 'WORD_RACE_NICKNAME';
      if (aboutGame && !game) return fail(404, 'REPORT_TARGET_NOT_FOUND', 'Game not found.');
      const nickname = game && 'nickname' in game.opponent ? game.opponent.nickname : null;
      if (body.targetType === 'WORD_RACE_NICKNAME' && !nickname)
        return fail(400, 'REPORT_TARGET_INVALID', 'Partner games have no nickname to report.');
      const mine = contentReports.filter((r) => r.reporterUserId === db.user.id);
      if (
        mine.some(
          (r) => r.targetType === body.targetType && r.targetId === body.targetId && r.status === 'OPEN'
        )
      )
        return fail(409, 'REPORT_ALREADY_EXISTS', 'Already reported.');
      if (mine.filter((r) => Date.now() - Date.parse(r.createdAt) < HOUR).length >= 10)
        return HttpResponse.json(
          { error: 'RATE_LIMITED', message: 'Too many reports.' },
          { status: 429, headers: { 'Retry-After': '3600' } }
        );
      const report: MockContentReport = {
        id: `crep-${nextReport++}`,
        reporterUserId: db.user.id,
        targetType: body.targetType,
        targetId: body.targetId,
        targetUserId: aboutGame ? MOCK_STRANGER_ID : body.targetId,
        reason: body.reason,
        description: body.description?.trim() || null,
        // The backend writes the context itself and ignores the one sent.
        context:
          game && aboutGame
            ? {
                ...(body.targetType === 'WORD_RACE_NICKNAME'
                  ? { nickname, gameId: game.id }
                  : { mode: game.mode, opponentNickname: nickname, moves: [] }),
                topic: game.topic,
                opponentId: MOCK_STRANGER_ID,
                reporterId: db.user.id,
                reporterNickname: db.user.nickname ?? null,
              }
            : (body.context ?? null),
        status: 'OPEN',
        adminNote: null,
        createdAt: new Date().toISOString(),
        resolvedAt: null,
      };
      contentReports.unshift(report);
      return HttpResponse.json({ report }, { status: 201 });
    })
  ),
];
