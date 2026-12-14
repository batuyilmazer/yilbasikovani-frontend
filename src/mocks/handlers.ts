import { http, HttpResponse, delay, type HttpResponseResolver } from 'msw';
import type { AppState, AppStatus, ChatMessage, MatchInfoResponse } from '../api/types';
import type { RegisterRequest, User } from '../api/types';
import { registrationAnswersProblem } from '../pages/auth/registration';
import {
  ACCESS_TOKEN,
  PHASES,
  SEED_EMAIL,
  accounts,
  db,
  getPhase,
  hasNoMatch,
  makeAnswer,
  observers,
  saveUser,
  seedUser,
  session,
} from './state';
import { addMatchReport } from './admin';
import { wordRaceHistory } from './wordRace';

const fail = (status: number, error: string, message: string) =>
  HttpResponse.json({ error, message }, { status });

const DAY = 24 * 60 * 60 * 1000;

/** Dates that fit the phase: past milestones are behind, upcoming ones ahead. */
function statusFor(phase: AppState): AppStatus {
  const step = PHASES.indexOf(phase);
  const at = (milestone: number) => new Date(Date.now() + (milestone - step) * 3 * DAY + DAY).toISOString();
  return {
    currentState: phase,
    registrationDeadline: at(0),
    matchingDate: at(1),
    revealDate: at(3),
    eventEndDate: at(4),
  };
}

const phaseAtLeast = (phase: AppState) => PHASES.indexOf(getPhase()) >= PHASES.indexOf(phase);

/** Wraps a resolver so it answers 401 without the mock access token, like the real API. */
const authed =
  (resolver: HttpResponseResolver): HttpResponseResolver =>
  (info) =>
    info.request.headers.get('Authorization') === `Bearer ${ACCESS_TOKEN}`
      ? resolver(info)
      : fail(401, 'UNAUTHORIZED', 'Oturum bulunamadı');

const MOCK_VAPID_PUBLIC_KEY =
  'BCeGr9E89OMqjPC0vGss-gJyUAHsQfeFVDL_nNs8eGri0aHQzAs6tUFMYoho1kV3dFrMl3ddDqzuyNMUVkCXtks';

/** Account-wide notification preferences (all on by default, like the real API). */
let notificationPreferences = {
  announcements: true,
  matchReady: true,
  chatOpened: true,
  newMessage: true,
  gameInvites: true,
  discoveryActivity: true,
  eventUpdates: true,
};

const signIn = (user: User) => {
  session.start(user);
  return { access: ACCESS_TOKEN };
};

export const handlers = [
  // Small latency so loading states are visible.
  http.all('*', async ({ request }) => {
    if (new URL(request.url).origin === location.origin) await delay(150);
  }),

  http.get('/status', () => HttpResponse.json({ status: statusFor(getPhase()) })),

  // --- backend feature flags: push and announcements on, games only after matching ---
  http.get('/features', () => {
    const gamePhase = getPhase() === 'MATCHED_PHASE' || getPhase() === 'DELIVERY_AND_CHAT_PHASE';
    return HttpResponse.json({
      features: {
        push: { available: true },
        announcements: { available: true },
        live: { available: true },
        place: { available: false, code: 'FEATURE_DISABLED' },
        'game.wordRace': gamePhase ? { available: true } : { available: false, code: 'PHASE_NOT_OPEN' },
        'game.drawGuess': gamePhase ? { available: true } : { available: false, code: 'PHASE_NOT_OPEN' },
      },
    });
  }),

  // --- web push (a throwaway key; nothing is ever pushed) ---
  http.get('/push/vapid-public-key', () => HttpResponse.json({ publicKey: MOCK_VAPID_PUBLIC_KEY })),
  http.post(
    '/push/subscriptions',
    authed(() => HttpResponse.json({ subscription: { id: 'mock-subscription' } }, { status: 201 }))
  ),
  http.delete(
    '/push/subscriptions',
    authed(() => new HttpResponse(null, { status: 204 }))
  ),
  http.get(
    '/me/notification-preferences',
    authed(() => HttpResponse.json({ preferences: notificationPreferences }))
  ),
  http.patch(
    '/me/notification-preferences',
    authed(async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      const entries = Object.entries(body ?? {});
      if (
        !entries.length ||
        entries.some(([key, value]) => !(key in notificationPreferences) || typeof value !== 'boolean')
      )
        return fail(400, 'VALIDATION_ERROR', 'Invalid preferences');
      notificationPreferences = {
        ...notificationPreferences,
        ...(body as Partial<typeof notificationPreferences>),
      };
      return HttpResponse.json({ preferences: notificationPreferences });
    })
  ),

  // --- auth ---
  http.post('/auth/login', async ({ request }) => {
    const { email, password } = (await request.json()) as { email: string; password: string };
    // The register form tries to sign in first, so unknown emails must fail here.
    if (email.toLowerCase() === SEED_EMAIL) return HttpResponse.json(signIn(seedUser));
    const account = accounts.get(email);
    if (!account || account.password !== password) {
      return fail(401, 'INVALID_CREDENTIALS', 'E-posta veya şifre hatalı');
    }
    return HttpResponse.json(signIn(account.user));
  }),
  http.post('/auth/register', async ({ request }) => {
    if (getPhase() !== 'REGISTRATION_OPEN')
      return fail(400, 'PHASE_NOT_OPEN', 'REGISTRATION_OPEN phase is not open');
    const body = (await request.json()) as RegisterRequest;
    // Same questionnaire rules the backend is asked to apply (docs/backend/kayit-sorulari-sozlesmesi.md).
    const problem = registrationAnswersProblem({
      interests: body.interests ?? [],
      answers: body.answers ?? [],
    });
    if (problem) {
      return HttpResponse.json(
        {
          error: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: [{ path: ['interests'], message: problem }],
        },
        { status: 400 }
      );
    }
    if (body.email.toLowerCase() === SEED_EMAIL || accounts.get(body.email)) {
      return fail(409, 'EMAIL_IN_USE', 'This email is already in use.');
    }
    const user: User = {
      id: db.user.id,
      email: body.email,
      emailVerified: false,
      participant: {
        firstName: body.firstName,
        lastName: body.lastName,
        gender: body.gender as never,
        department: body.department,
        interests: body.interests,
        answers: body.answers,
        giftAvoidance: body.giftAvoidance ?? null,
      },
    };
    accounts.save(body.password, user);
    // Like the backend, the verification mail goes out on registration. No inbox in the
    // mock: act as if its link was opened a moment after the verify-pending page shows.
    setTimeout(() => location.assign('/auth/verify-email?token=mock-token'), 2500);
    return HttpResponse.json({ newUser: user, ...signIn(user) }, { status: 201 });
  }),
  http.post('/auth/refresh', () =>
    session.active ? HttpResponse.json({ access: ACCESS_TOKEN }) : fail(401, 'INVALID_REFRESH', 'Oturum yok')
  ),
  http.post('/auth/logout', () => {
    session.end();
    return HttpResponse.json({ msg: 'Çıkış yapıldı' });
  }),
  http.post('/auth/logout-all', () => {
    session.end();
    return HttpResponse.json({ msg: 'Tüm oturumlar kapatıldı' });
  }),
  http.post('/auth/2fa', async ({ request }) => {
    const { scope } = (await request.json()) as { scope?: string };
    if (db.user.emailVerified) return fail(409, 'EMAIL_ALREADY_VERIFIED', 'Email is already verified.');
    // No inbox in the mock: act as if the link in the email was clicked a moment later,
    // so the real verify page runs and refreshes the user.
    if (scope === 'verify-email') {
      setTimeout(() => location.assign('/auth/verify-email?token=mock-token'), 1000);
    }
    return HttpResponse.json({ msg: 'Doğrulama e-postası gönderildi (mock)' });
  }),
  http.post('/auth/verify-email', () => {
    db.user.emailVerified = true;
    saveUser();
    return HttpResponse.json({ msg: 'E-posta doğrulandı' });
  }),
  http.post('/auth/reset-password-2fa', () =>
    HttpResponse.json({ msg: 'Sıfırlama e-postası gönderildi (mock)' })
  ),
  http.post('/auth/reset-password', () => HttpResponse.json({ msg: 'Şifre güncellendi' })),
  http.post(
    '/auth/delete-account',
    authed(() => {
      if (getPhase() !== 'REGISTRATION_OPEN') {
        return fail(
          400,
          'ACCOUNT_DELETION_NOT_ALLOWED',
          'You can not delete your account after the matches are made.'
        );
      }
      accounts.remove(db.user.email);
      session.end();
      return HttpResponse.json({ msg: 'Hesap silindi' });
    })
  ),

  http.get(
    '/me',
    authed(() =>
      HttpResponse.json({
        user: { ...db.user, adminRole: observers.get(db.user.id) ? 'observer' : null },
        sessions: [
          {
            userAgent: navigator.userAgent,
            ip: '127.0.0.1',
            deviceId: 'mock-device',
            createdAt: new Date(Date.now() - DAY).toISOString(),
            expiresAt: new Date(Date.now() + 7 * DAY).toISOString(),
          },
        ],
      })
    )
  ),

  // --- match & discovery questions ---
  http.get(
    '/match',
    authed(() => {
      if (!phaseAtLeast('MATCHED_PHASE'))
        return fail(400, 'PHASE_NOT_OPEN', 'MATCHED_PHASE phase is not open');
      if (hasNoMatch()) return fail(404, 'MATCH_NOT_FOUND', 'Match not found');
      const body: MatchInfoResponse = {
        matchedParticipant: {
          firstName: 'A***',
          lastName: 'Y***',
          interests: ['film-sinema', 'kahve-kulturu', 'tiyatro', 'kedi'],
          giftAvoidance: 'Fıstık alerjim var, kokulu mum da istemem.',
          campus: 'AYAZAGA',
        },
        // Backend #13: no score for users, only the common ground.
        common: { hobbies: ['film-sinema', 'kahve-kulturu'], tags: [] },
      };
      return HttpResponse.json(body);
    })
  ),
  http.post(
    '/match/report',
    // Same rules as the backend (#33).
    authed(async ({ request }) => {
      const body = (await request.json()) as {
        scope?: 'CHAT' | 'QUESTIONS';
        messageIds?: string[];
        description?: string;
      };
      if ((body.scope !== 'CHAT' && body.scope !== 'QUESTIONS') || (body.description ?? '').length > 1000)
        return fail(400, 'VALIDATION_ERROR', 'Invalid report.');
      const ids = new Set(body.scope === 'CHAT' ? body.messageIds : []);
      const reportedMessages = db.messages.filter((m) => ids.has(m.id) && m.senderId !== db.user.id);
      if (body.scope === 'CHAT' && (ids.size < 1 || ids.size > 20 || reportedMessages.length !== ids.size))
        return fail(400, 'INVALID_REPORTED_MESSAGES', 'Select 1-20 messages of your match.');
      const report = addMatchReport({
        scope: body.scope,
        description: body.description || null,
        reportedMessages,
      });
      if (!report) return fail(409, 'REPORT_ALREADY_EXISTS', 'You already have an open report.');
      return HttpResponse.json({ success: true, report }, { status: 201 });
    })
  ),
  http.get(
    '/questions',
    authed(() => HttpResponse.json({ questions: db.questions }))
  ),
  http.get(
    '/questions/my-answers',
    authed(() => HttpResponse.json({ answers: db.myAnswers }))
  ),
  http.get(
    '/questions/partner-answers',
    // Like the backend: the partner's text stays hidden until you answer the same question.
    authed(() => {
      const mine = new Set(db.myAnswers.map((a) => a.questionId));
      const answers = db.partnerAnswers.map((a) => (mine.has(a.questionId) ? a : { ...a, answerText: null }));
      return HttpResponse.json({ answers });
    })
  ),
  http.post(
    '/questions/answer',
    authed(async ({ request }) => {
      const { questionId, answer } = (await request.json()) as { questionId: string; answer: string };
      const question = db.questions.find((q) => q.id === questionId);
      if (!question) return fail(404, 'QUESTION_NOT_FOUND', 'Question not found');
      if (db.myAnswers.some((a) => a.questionId === questionId)) {
        return fail(409, 'ANSWER_ALREADY_EXISTS', 'You already answered this question');
      }
      const text = answer?.trim() ?? '';
      if (!text || text.length > 1000 || (question.options && !question.options.includes(text))) {
        return fail(400, 'VALIDATION_ERROR', 'Validation failed');
      }
      db.myAnswers.push(makeAnswer(db.user.id, questionId, text));
      // A question you ask first gets a partner answer a few seconds later (seen on the next poll).
      if (!db.partnerAnswers.some((a) => a.questionId === questionId)) {
        setTimeout(
          () =>
            db.partnerAnswers.push(
              makeAnswer(db.partnerId, questionId, question.options ? question.options[0] : 'Güzel soru! 😊')
            ),
          3000
        );
      }
      return HttpResponse.json({ success: true, message: 'Cevap kaydedildi' });
    })
  ),

  // --- nickname (same rules as the backend, minus the profanity list) ---
  http.patch(
    '/me/nickname',
    authed(async ({ request }) => {
      const { nickname = '' } = (await request.json()) as { nickname?: string };
      const trimmed = nickname.trim();
      if (trimmed.length < 3 || trimmed.length > 20 || !/^[\p{L}\p{N}_.-]+$/u.test(trimmed))
        return fail(400, 'VALIDATION_ERROR', 'Invalid nickname.');
      if (['admin', 'santa', 'sistem'].includes(trimmed.toLocaleLowerCase('tr')))
        return fail(400, 'NICKNAME_NOT_ALLOWED', 'This nickname is reserved.');
      if (trimmed.toLocaleLowerCase('tr') === 'kartanesi')
        return fail(409, 'NICKNAME_TAKEN', 'This nickname is taken.');
      db.user = { ...db.user, nickname: trimmed };
      saveUser();
      return HttpResponse.json({ nickname: trimmed });
    })
  ),

  // --- word race history (games: ./wordRace.ts over ./socket.ts) ---
  http.get(
    '/games/word-race/history',
    authed(({ request }) => {
      const params = new URL(request.url).searchParams;
      const page = Math.max(1, Number(params.get('page') ?? 1));
      const pageSize = Math.max(1, Number(params.get('pageSize') ?? 50));
      return HttpResponse.json({
        items: wordRaceHistory.slice((page - 1) * pageSize, page * pageSize),
        pagination: { page, pageSize, total: wordRaceHistory.length },
      });
    })
  ),

  // --- unread chat messages (#15): the partner's messages after the last read ---
  http.get(
    '/chat/unread-count',
    authed(() => {
      if (!phaseAtLeast('DELIVERY_AND_CHAT_PHASE'))
        return fail(400, 'PHASE_NOT_OPEN', 'DELIVERY_AND_CHAT_PHASE phase is not open');
      const count = db.messages.filter(
        (message) => message.senderId !== db.user.id && Date.parse(message.createdAt) > db.chatReadAt
      ).length;
      return HttpResponse.json({ count });
    })
  ),
  http.post(
    '/chat/read',
    authed(() => {
      db.chatReadAt = Date.now();
      return new HttpResponse(null, { status: 204 });
    })
  ),

  // --- chat history (live messages: ./socket.ts) ---
  http.get(
    '/chat/messages',
    authed(({ request }) => {
      if (!phaseAtLeast('DELIVERY_AND_CHAT_PHASE'))
        return fail(400, 'PHASE_NOT_OPEN', 'DELIVERY_AND_CHAT_PHASE phase is not open');
      const params = new URL(request.url).searchParams;
      const limit = Number(params.get('limit') ?? 50);
      const offset = Number(params.get('offset') ?? 0);
      // Newest first, like the backend's paging.
      const newestFirst: ChatMessage[] = [...db.messages].reverse();
      if (offset === 0) db.chatReadAt = Date.now(); // like the backend: the newest page marks it read
      const page = newestFirst.slice(offset, offset + limit);
      return HttpResponse.json({
        messages: page,
        pagination: {
          total: db.messages.length,
          limit,
          offset,
          hasMore: offset + limit < db.messages.length,
        },
      });
    })
  ),
];
