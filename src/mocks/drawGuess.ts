import { http, HttpResponse, type HttpResponseResolver } from 'msw';
import type { Drawing, DrawGuessItem, Stroke } from '../games/drawGuess/types';
import { ACCESS_TOKEN, db, getPhase, hasNoMatch } from './state';

/**
 * Mock draw-guess (backend #18) for `npm run dev:mock`, with a bot playing the match: it has
 * one drawing waiting for the player's guess, guesses the player's drawings after 5 s (right
 * about half the time) and draws something new 10 s after the player guessed. Live events go
 * out on the `/games` socket (./socket.ts) like the backend's.
 */

type Emit = (event: string, data: unknown) => void;

interface Row {
  id: string;
  matchId: string;
  artistId: string;
  guesserId: string;
  answer: string;
  drawing: Drawing;
  guess: string | null;
  isCorrect: boolean | null;
  createdAt: string;
  guessedAt: string | null;
}

const MAX_PER_DAY = 20;
const BOT_WRONG_GUESSES = ['kedi', 'bulut', 'çiçek', 'ev', 'balon'];

const circle = (cx: number, cy: number, r: number, color: string, size = 6): Stroke => ({
  color,
  size,
  points: Array.from({ length: 33 }, (_, i): [number, number] => [
    Math.round(cx + r * Math.cos((i / 32) * 2 * Math.PI)),
    Math.round(cy + r * Math.sin((i / 32) * 2 * Math.PI)),
  ]),
});

const line = (points: [number, number][], color: string, size = 6): Stroke => ({ color, size, points });

/** The bot's doodles. */
const DOODLES: { answer: string; drawing: Drawing }[] = [
  {
    answer: 'Yılbaşı ağacı',
    drawing: {
      strokes: [
        line(
          [
            [200, 40],
            [130, 150],
            [270, 150],
            [200, 40],
          ],
          '#27ae60',
          8
        ),
        line(
          [
            [200, 110],
            [110, 230],
            [290, 230],
            [200, 110],
          ],
          '#27ae60',
          8
        ),
        line(
          [
            [185, 230],
            [185, 270],
            [215, 270],
            [215, 230],
          ],
          '#6d4c41',
          8
        ),
        circle(200, 32, 10, '#f1c40f'),
      ],
    },
  },
  {
    answer: 'Kardan adam',
    drawing: {
      strokes: [
        circle(200, 210, 60, '#2980b9'),
        circle(200, 110, 40, '#2980b9'),
        line(
          [
            [200, 110],
            [235, 118],
          ],
          '#e67e22',
          6
        ),
        circle(186, 100, 3, '#000000', 4),
        circle(212, 100, 3, '#000000', 4),
      ],
    },
  },
  {
    answer: 'Güneş',
    drawing: {
      strokes: [
        circle(200, 150, 50, '#e67e22', 8),
        ...Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * 2 * Math.PI;
          return line(
            [
              [Math.round(200 + 70 * Math.cos(a)), Math.round(150 + 70 * Math.sin(a))],
              [Math.round(200 + 100 * Math.cos(a)), Math.round(150 + 100 * Math.sin(a))],
            ],
            '#f1c40f',
            6
          );
        }),
      ],
    },
  },
];

const HOUR = 3600_000;
const rows: Row[] = [
  {
    id: 'mock-dg-1',
    matchId: 'mock-match',
    artistId: db.user.id,
    guesserId: db.partnerId,
    answer: 'Güneş',
    drawing: DOODLES[2].drawing,
    guess: 'güneş',
    isCorrect: true,
    createdAt: new Date(Date.now() - 26 * HOUR).toISOString(),
    guessedAt: new Date(Date.now() - 25 * HOUR).toISOString(),
  },
  {
    id: 'mock-dg-2',
    matchId: 'mock-match',
    artistId: db.partnerId,
    guesserId: db.user.id,
    answer: DOODLES[0].answer,
    drawing: DOODLES[0].drawing,
    guess: null,
    isCorrect: null,
    createdAt: new Date(Date.now() - 2 * HOUR).toISOString(),
    guessedAt: null,
  },
];

/** Every drawing, for the admin mock. */
export const allDrawGuesses = (): Row[] => rows;

let emit: Emit = () => {};
let nextId = 3;
let nextDoodle = 1;

/** A new `/games` connection; returns a cleanup for when it closes. */
export function connectDrawGuess(send: Emit): () => void {
  emit = send;
  return () => {
    emit = () => {};
  };
}

const normalize = (text: string) => text.toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();

function viewFor(row: Row, userId: string): DrawGuessItem {
  const role = row.artistId === userId ? 'ARTIST' : 'GUESSER';
  const revealed = row.guess !== null;
  return {
    id: row.id,
    role,
    status: revealed ? 'REVEALED' : 'WAITING_GUESS',
    drawing: row.drawing,
    answer: role === 'ARTIST' || revealed ? row.answer : null,
    guess: row.guess,
    isCorrect: row.isCorrect,
    createdAt: row.createdAt,
    guessedAt: row.guessedAt,
  };
}

function guess(row: Row, text: string) {
  row.guess = text;
  row.isCorrect = normalize(text) === normalize(row.answer);
  row.guessedAt = new Date().toISOString();
}

/** The bot draws something new unless it already waits for a guess. */
function botDraws() {
  if (rows.some((row) => row.artistId === db.partnerId && row.guess === null)) return;
  const doodle = DOODLES[nextDoodle++ % DOODLES.length];
  const row: Row = {
    id: `mock-dg-${nextId++}`,
    matchId: 'mock-match',
    artistId: db.partnerId,
    guesserId: db.user.id,
    answer: doodle.answer,
    drawing: doodle.drawing,
    guess: null,
    isCorrect: null,
    createdAt: new Date().toISOString(),
    guessedAt: null,
  };
  rows.unshift(row);
  emit('drawGuess:new', { item: viewFor(row, db.user.id) });
}

const fail = (status: number, error: string, message: string) =>
  HttpResponse.json({ error, message }, { status });

/** Auth, feature flag and phase checks of the backend's featureGuard. */
const guarded =
  (resolver: HttpResponseResolver): HttpResponseResolver =>
  (info) => {
    if (info.request.headers.get('Authorization') !== `Bearer ${ACCESS_TOKEN}`)
      return fail(401, 'UNAUTHORIZED', 'Invalid or expired token');
    const phase = getPhase();
    if (phase !== 'MATCHED_PHASE' && phase !== 'DELIVERY_AND_CHAT_PHASE')
      return fail(400, 'PHASE_NOT_OPEN', 'Games open after matching.');
    if (hasNoMatch()) return fail(409, 'NO_PARTNER', 'You have no Secret Santa match yet.');
    return resolver(info);
  };

export const drawGuessHandlers = [
  http.get(
    '/games/draw-guess',
    guarded(({ request }) => {
      const params = new URL(request.url).searchParams;
      const page = Math.max(1, Number(params.get('page') ?? 1));
      const pageSize = Math.max(1, Math.min(200, Number(params.get('pageSize') ?? 50)));
      return HttpResponse.json({
        items: rows.slice((page - 1) * pageSize, page * pageSize).map((row) => viewFor(row, db.user.id)),
        pagination: { page, pageSize, total: rows.length },
      });
    })
  ),
  http.post(
    '/games/draw-guess',
    guarded(async ({ request }) => {
      const body = (await request.json()) as { answer?: unknown; drawing?: Drawing };
      const answer = typeof body.answer === 'string' ? body.answer.trim() : '';
      if (!answer || answer.length > 60 || !Array.isArray(body.drawing?.strokes))
        return fail(400, 'VALIDATION_ERROR', 'Invalid request body');
      const pending = rows.find((row) => row.artistId === db.user.id && row.guess === null);
      if (pending) return fail(409, 'DRAWING_PENDING', 'Your partner has not guessed your last drawing yet.');
      const today = rows.filter(
        (row) => row.artistId === db.user.id && Date.parse(row.createdAt) > Date.now() - 24 * HOUR
      ).length;
      if (today >= MAX_PER_DAY) return fail(429, 'RATE_LIMITED', 'Daily drawing limit reached.');
      const row: Row = {
        id: `mock-dg-${nextId++}`,
        matchId: 'mock-match',
        artistId: db.user.id,
        guesserId: db.partnerId,
        answer,
        drawing: body.drawing,
        guess: null,
        isCorrect: null,
        createdAt: new Date().toISOString(),
        guessedAt: null,
      };
      rows.unshift(row);
      setTimeout(() => {
        const right = Math.random() < 0.5;
        guess(row, right ? answer : BOT_WRONG_GUESSES[nextId % BOT_WRONG_GUESSES.length]);
        emit('drawGuess:revealed', { item: viewFor(row, db.user.id) });
      }, 5000);
      return HttpResponse.json({ item: viewFor(row, db.user.id) }, { status: 201 });
    })
  ),
  http.get(
    '/games/draw-guess/:id',
    guarded(({ params }) => {
      const row = rows.find((r) => r.id === params.id);
      return row
        ? HttpResponse.json({ item: viewFor(row, db.user.id) })
        : fail(404, 'DRAWING_NOT_FOUND', 'Drawing not found.');
    })
  ),
  http.post(
    '/games/draw-guess/:id/guess',
    guarded(async ({ params, request }) => {
      const row = rows.find((r) => r.id === params.id && r.guesserId === db.user.id);
      if (!row) return fail(404, 'DRAWING_NOT_FOUND', 'Drawing not found.');
      if (row.guess !== null) return fail(409, 'ALREADY_GUESSED', 'You already guessed this drawing.');
      const body = (await request.json()) as { guess?: unknown };
      const text = typeof body.guess === 'string' ? body.guess.trim() : '';
      if (!text || text.length > 60) return fail(400, 'VALIDATION_ERROR', 'Invalid request body');
      guess(row, text);
      setTimeout(botDraws, 10_000);
      return HttpResponse.json({ item: viewFor(row, db.user.id) });
    })
  ),
];
