import { db } from './state';
import type {
  Slot,
  WordRaceMode,
  WordRaceOpponent,
  WordRaceEndReason,
  WordRaceHistoryItem,
  WordRaceMove,
  WordRaceStatePayload,
} from '../games/wordRace/types';

/**
 * Mock word race server for `npm run dev:mock`: the backend's rules (bar, speed-up, invites)
 * with a bot playing the partner. The bot accepts invites after a moment, answers with a
 * topic word after 1–3.5 s, and starts running out of words as the game goes on. It also
 * invites the player once, a few seconds after the first connection, to show the invite toast.
 * `window.mockNoTopic()` in the console makes every later game fail with NO_TOPIC_AVAILABLE.
 * The stranger queue needs a nickname (NICKNAME_REQUIRED) and finds a bot stranger after 3 s.
 */

type Emit = (event: string, data: unknown) => void;
type Ack =
  { ok: true; [key: string]: unknown } | { error: { code: string; message: string; details?: unknown } };

const SETTINGS = {
  baseSpeed: 0.12,
  speedUpPerMove: 0.04,
  inviteTtlSec: 60,
  reconnectGraceSec: 20,
  startDelaySec: 3,
  inviteCooldownSec: 30,
  queueTimeoutSec: 60,
};
const TOPIC = {
  id: 'mock-fruits',
  name: 'Meyveler',
  words: [
    'Elma',
    'Armut',
    'Muz',
    'Çilek',
    'Kiraz',
    'Vişne',
    'Karpuz',
    'Kavun',
    'Üzüm',
    'Şeftali',
    'Kayısı',
    'Erik',
    'İncir',
    'Nar',
    'Ayva',
    'Portakal',
    'Mandalina',
    'Limon',
    'Greyfurt',
    'Ananas',
    'Kivi',
    'Mango',
    'Avokado',
    'Böğürtlen',
    'Ahududu',
    'Yaban mersini',
    'Dut',
    'Hurma',
    'Trabzon hurması',
    'Muşmula',
    'Kestane',
    'Papaya',
    'Hindistan cevizi',
    'Liçi',
    'Nektarin',
    'Pomelo',
    'Kumkat',
  ],
};

const TR: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
const normalize = (word: string) =>
  word
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâîû]/g, (c) => TR[c] ?? c)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
/** Other spellings of an answer (backend #36): they count as the answer itself. */
const ALIASES: [string, string][] = [
  ['kiwi', 'Kivi'],
  ['mersin', 'Yaban mersini'],
  ['coconut', 'Hindistan cevizi'],
];
const ACCEPTED = new Map([
  ...TOPIC.words.map((word): [string, string] => [normalize(word), word]),
  ...ALIASES.map(([alias, word]): [string, string] => [normalize(alias), word]),
]);

/** One letter wrong, missing, extra or swapped with its neighbour (backend #34, level 2). */
function withinOneEdit(a: string, b: string): boolean {
  if (a.length === b.length) {
    const diff = [...a].flatMap((letter, i) => (letter === b[i] ? [] : [i]));
    if (diff.length <= 1) return true;
    const [i, j] = diff;
    return diff.length === 2 && j === i + 1 && a[i] === b[j] && a[j] === b[i];
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  if (long.length - short.length !== 1) return false;
  return [...long].some((_, i) => long.slice(0, i) + long.slice(i + 1) === short);
}

/**
 * The answer a typed word stands for: exact or an alias, else one typo when both sides have at
 * least 5 letters. The backend also takes one word off ("mersin" → "Yaban mersini"); left out here.
 */
function findAnswer(typed: string, used: Set<string>): string | undefined {
  const key = normalize(typed);
  const exact = ACCEPTED.get(key);
  if (exact || key.length < 5 || /[0-9]/.test(key)) return exact;
  const near = [...ACCEPTED].filter(([form]) => form.length >= 5 && withinOneEdit(key, form));
  return (near.find(([, word]) => !used.has(normalize(word))) ?? near[0])?.[1];
}

/** Words the bot tries that are not in the topic. */
const BOT_MISSES = ['Domates', 'Patates', 'Havuç', 'Ceviz'];
/** The bot's typo: the last two letters of a long word swapped ("Karpuz" → "Karpzu"). */
const misspell = (word: string) => (word.length < 6 ? word : word.slice(0, -2) + word.at(-1) + word.at(-2));

const YOU: Slot = 0;
const BOT: Slot = 1;

const STRANGER_NICKNAMES = ['kar_tanesi', 'GeyikBey', 'ren.geyigi', 'kestane-kebap', 'Zencefil42'];

interface Game {
  id: string;
  mode: WordRaceMode;
  opponent: WordRaceOpponent;
  turn: Slot;
  pos: number;
  speed: number;
  turnStartedAt: number;
  startsAt: number;
  used: Set<string>;
  moves: WordRaceMove[];
  timer?: ReturnType<typeof setTimeout>;
  botTimer?: ReturnType<typeof setTimeout>;
  startedAt: string;
}

let emit: Emit = () => {};
let game: Game | null = null;
let incoming: { inviteId: string; expiresAt: number } | null = null;
let outgoing: { inviteId: string; expiresAt: number; timer: ReturnType<typeof setTimeout> } | null = null;
let queueTimer: ReturnType<typeof setTimeout> | null = null;
let queueExpiresAt: number | null = null;
let queueTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
let lastInviteAt = 0;
let botInvited = false;
let nextId = 1;
let noTopic = false;

/** Like a backend without a topic of at least `minTopicWords` words: games cannot start. */
export function setMockNoTopic(value = true): void {
  noTopic = value;
}
export const wordRaceHistory: WordRaceHistoryItem[] = [];

const fail = (code: string, message: string, details?: unknown): Ack => ({
  error: details === undefined ? { code, message } : { code, message, details },
});
const edge = (slot: Slot) => (slot === 0 ? -1 : 1);
const posAt = (g: Game, now: number) =>
  Math.max(-1, Math.min(1, g.pos + edge(g.turn) * g.speed * (Math.max(0, now - g.turnStartedAt) / 1000)));
const deadlineOf = (g: Game) => g.turnStartedAt + (Math.abs(edge(g.turn) - g.pos) / g.speed) * 1000;

function stateOf(g: Game): WordRaceStatePayload {
  const now = Date.now();
  return {
    gameId: g.id,
    mode: g.mode,
    topic: { id: TOPIC.id, name: TOPIC.name },
    you: YOU,
    opponent: g.opponent,
    startsAt: g.startsAt,
    turn: g.turn,
    pos: posAt(g, now),
    speed: g.speed,
    turnStartedAt: g.turnStartedAt,
    deadline: deadlineOf(g),
    serverNow: now,
    moves: g.moves,
  };
}

function finish(g: Game, loser: Slot, reason: WordRaceEndReason) {
  clearTimeout(g.timer);
  clearTimeout(g.botTimer);
  game = null;
  const result = loser === YOU ? 'LOSS' : 'WIN';
  wordRaceHistory.unshift({
    id: g.id,
    mode: g.mode,
    topic: TOPIC.name,
    opponent: g.opponent,
    result,
    endReason: reason,
    moveCount: g.moves.length,
    startedAt: g.startedAt,
    endedAt: new Date().toISOString(),
  });
  emit('wordRace:end', { gameId: g.id, reason, result, moves: g.moves });
}

function scheduleTimeout(g: Game) {
  clearTimeout(g.timer);
  g.timer = setTimeout(() => finish(g, g.turn, 'TIMEOUT'), Math.max(0, deadlineOf(g) - Date.now()));
}

function play(g: Game, by: Slot, word: string) {
  const now = Date.now();
  g.pos = posAt(g, now);
  g.used.add(normalize(word));
  g.moves.push({ by, word });
  g.turn = by === YOU ? BOT : YOU;
  g.turnStartedAt = now;
  g.speed = SETTINGS.baseSpeed * (1 + SETTINGS.speedUpPerMove * g.moves.length);
  scheduleTimeout(g);
  emit('wordRace:move', { ...stateOf(g), word, by });
  if (g.turn === BOT) scheduleBot(g);
}

/** The bot answers in 1–3.5 s; the longer the game, the likelier it is stuck for words. */
function scheduleBot(g: Game) {
  const stuck = g.moves.length > 5 && Math.random() < 0.25;
  if (stuck) return; // lets the bar reach its edge
  const unused = TOPIC.words.filter((word) => !g.used.has(normalize(word)));
  if (unused.length === 0) return;
  const word = unused[Math.floor(Math.random() * unused.length)];
  const attempt = (typed: string, result: object) =>
    emit('wordRace:attempt', { gameId: g.id, by: BOT, word: typed, ...result, serverNow: Date.now() });
  const answer = () => {
    if (game !== g || g.turn !== BOT) return;
    attempt(Math.random() < 0.3 ? misspell(word) : word, { accepted: true, answer: word });
    play(g, BOT, word);
  };
  const tryIt = () => {
    if (game !== g || g.turn !== BOT) return;
    // Now and then a wrong word first (backend #38: the opponent sees it).
    if (Math.random() > 0.35) return answer();
    const miss = BOT_MISSES[Math.floor(Math.random() * BOT_MISSES.length)];
    attempt(miss, { accepted: false, code: 'WORD_NOT_IN_TOPIC' });
    g.botTimer = setTimeout(answer, 1200);
  };
  g.botTimer = setTimeout(tryIt, Math.max(0, g.startsAt - Date.now()) + 1000 + Math.random() * 2500);
}

function clearQueue() {
  if (queueTimer) clearTimeout(queueTimer);
  if (queueTimeoutTimer) clearTimeout(queueTimeoutTimer);
  queueTimer = null;
  queueTimeoutTimer = null;
  queueExpiresAt = null;
}

function closeInvite(inviteId: string, reason: 'EXPIRED' | 'CANCELLED' | 'DECLINED' | 'ACCEPTED') {
  emit('wordRace:inviteClosed', { inviteId, reason });
}

function start(mode: WordRaceMode = 'MATCH') {
  if (incoming) closeInvite(incoming.inviteId, 'ACCEPTED');
  incoming = null;
  if (outgoing) clearTimeout(outgoing.timer);
  outgoing = null;
  clearQueue();
  const opponent: WordRaceOpponent =
    mode === 'MATCH'
      ? { partner: true }
      : { nickname: STRANGER_NICKNAMES[Math.floor(Math.random() * STRANGER_NICKNAMES.length)] };
  const startsAt = Date.now() + SETTINGS.startDelaySec * 1000;
  const g: Game = {
    id: `mock-game-${nextId++}`,
    mode,
    opponent,
    turn: Math.random() < 0.5 ? YOU : BOT,
    pos: 0,
    speed: SETTINGS.baseSpeed,
    turnStartedAt: startsAt,
    startsAt,
    used: new Set(),
    moves: [],
    startedAt: new Date().toISOString(),
  };
  game = g;
  scheduleTimeout(g);
  emit('wordRace:start', { ...stateOf(g), opponent });
  if (g.turn === BOT) scheduleBot(g);
  return g.id;
}

/** A new `/games` connection; returns a cleanup for when it closes. */
export function connectWordRace(send: Emit): () => void {
  emit = send;
  if (game) emit('wordRace:state', stateOf(game));
  let inviteTimer: ReturnType<typeof setTimeout> | undefined;
  if (!botInvited) {
    botInvited = true;
    inviteTimer = setTimeout(() => {
      if (game || outgoing) return;
      const invite = {
        inviteId: `mock-invite-${nextId++}`,
        expiresAt: Date.now() + SETTINGS.inviteTtlSec * 1000,
      };
      incoming = invite;
      emit('wordRace:invited', { ...invite, from: 'partner', serverNow: Date.now() });
      setTimeout(() => {
        if (incoming?.inviteId !== invite.inviteId) return;
        incoming = null;
        closeInvite(invite.inviteId, 'EXPIRED');
      }, SETTINGS.inviteTtlSec * 1000);
    }, 6000);
  } else if (incoming) {
    // Like the backend (#19): a pending invite is sent again on connect.
    emit('wordRace:invited', { ...incoming, from: 'partner', serverNow: Date.now() });
  }
  return () => {
    clearTimeout(inviteTimer);
    // Like the backend, closing the last connection leaves the queue.
    clearQueue();
    emit = () => {};
  };
}

/** Answers a `wordRace:*` client event like the backend's ack. */
export function handleWordRaceEvent(name: string, data: Record<string, unknown>): Ack {
  switch (name) {
    case 'wordRace:state':
      return {
        ok: true,
        state: game ? stateOf(game) : null,
        queued: queueTimer !== null,
        queueExpiresAt,
        incomingInvite: incoming,
        outgoingInvite: outgoing && { inviteId: outgoing.inviteId, expiresAt: outgoing.expiresAt },
        serverNow: Date.now(),
      };

    case 'wordRace:queue': {
      if (game) return fail('ALREADY_IN_GAME', 'You are already in a game.');
      if (!db.user.nickname) return fail('NICKNAME_REQUIRED', 'Choose a nickname first.');
      if (queueTimer) return fail('ALREADY_QUEUED', 'You are already in the queue.');
      // A bot stranger shows up after 3 s, or (one time in five) nobody does and the queue times out.
      const nobody = Math.random() < 0.2;
      queueExpiresAt = Date.now() + SETTINGS.queueTimeoutSec * 1000;
      queueTimer = setTimeout(() => {
        if (!nobody) start('RANDOM');
      }, 3000);
      queueTimeoutTimer = setTimeout(() => {
        clearQueue();
        emit('wordRace:queueTimeout', {});
      }, SETTINGS.queueTimeoutSec * 1000);
      return { ok: true, queued: true, expiresAt: queueExpiresAt, serverNow: Date.now() };
    }

    case 'wordRace:leaveQueue': {
      const left = queueTimer !== null;
      clearQueue();
      return { ok: true, left };
    }

    case 'wordRace:invite': {
      if (game) return fail('ALREADY_IN_GAME', 'You are already in a game.');
      if (outgoing)
        return {
          ok: true,
          inviteId: outgoing.inviteId,
          expiresAt: outgoing.expiresAt,
          serverNow: Date.now(),
        };
      const wait = lastInviteAt + SETTINGS.inviteCooldownSec * 1000 - Date.now();
      if (wait > 0)
        return fail('RATE_LIMITED', 'Please wait before inviting again.', {
          retryAfterSec: Math.ceil(wait / 1000),
        });
      lastInviteAt = Date.now();
      const inviteId = `mock-invite-${nextId++}`;
      const expiresAt = Date.now() + SETTINGS.inviteTtlSec * 1000;
      // The bot declines one invite in four, otherwise accepts after 2.5 s.
      const declines = Math.random() < 0.25;
      outgoing = {
        inviteId,
        expiresAt,
        timer: setTimeout(() => {
          outgoing = null;
          if (declines) {
            emit('wordRace:declined', { inviteId });
            closeInvite(inviteId, 'DECLINED');
          } else {
            closeInvite(inviteId, 'ACCEPTED');
            if (!noTopic) start();
          }
        }, 2500),
      };
      return { ok: true, inviteId, expiresAt, serverNow: Date.now() };
    }

    case 'wordRace:cancelInvite': {
      if (!outgoing) return fail('INVITE_NOT_FOUND', 'Invite not found or expired.');
      clearTimeout(outgoing.timer);
      closeInvite(outgoing.inviteId, 'CANCELLED');
      outgoing = null;
      return { ok: true, cancelled: true };
    }

    case 'wordRace:accept': {
      if (!incoming || incoming.inviteId !== data.inviteId || incoming.expiresAt < Date.now())
        return fail('INVITE_NOT_FOUND', 'Invite not found or expired.');
      if (noTopic) {
        // The backend closes the invite before it looks for a topic.
        closeInvite(incoming.inviteId, 'ACCEPTED');
        incoming = null;
        return fail('NO_TOPIC_AVAILABLE', 'No topic is available right now.');
      }
      return { ok: true, gameId: start() };
    }

    case 'wordRace:decline':
      if (!incoming || incoming.inviteId !== data.inviteId)
        return fail('INVITE_NOT_FOUND', 'Invite not found.');
      closeInvite(incoming.inviteId, 'DECLINED');
      incoming = null;
      return { ok: true, declined: true };

    case 'wordRace:word': {
      if (!game) return fail('NOT_IN_GAME', 'You are not in a game.');
      if (Date.now() < game.startsAt) return fail('GAME_NOT_STARTED', 'The game has not started yet.');
      if (game.turn !== YOU) return fail('NOT_YOUR_TURN', 'It is not your turn.');
      const word = findAnswer(typeof data.word === 'string' ? data.word.slice(0, 60) : '', game.used);
      if (!word) return fail('WORD_NOT_IN_TOPIC', 'This word does not fit the topic.');
      if (game.used.has(normalize(word))) return fail('WORD_ALREADY_USED', 'This word was already used.');
      play(game, YOU, word);
      return { ok: true, word };
    }

    case 'wordRace:forfeit':
      if (!game) return fail('NOT_IN_GAME', 'You are not in a game.');
      finish(game, YOU, 'FORFEIT');
      return { ok: true };

    default:
      return fail('UNKNOWN_EVENT', `Unknown event ${name}.`);
  }
}
