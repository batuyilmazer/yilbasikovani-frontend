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
  makeAnswer,
  saveUser,
  seedUser,
  session,
} from './state';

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
    verifiedUserCount: 1234,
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
  http.get('/status/statistics', () => HttpResponse.json({ participants: 1234, matches: 617 })),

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
        user: db.user,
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
      const body: MatchInfoResponse = {
        matchedParticipant: {
          firstName: 'A***',
          lastName: 'Y***',
          interests: ['film-sinema', 'kahve-kulturu', 'tiyatro', 'kedi'],
          giftAvoidance: 'Fıstık alerjim var, kokulu mum da istemem.',
          campus: 'AYAZAGA',
        },
        blend: 0.82,
      };
      return HttpResponse.json(body);
    })
  ),
  http.post(
    '/match/report',
    authed(() => HttpResponse.json({ msg: 'Şikayet alındı' }))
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
