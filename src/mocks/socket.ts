import { ws } from 'msw';
import type { ChatMessage } from '../api/types';
import { ACCESS_TOKEN, db, getPhase } from './state';
import { connectWordRace, handleWordRaceEvent } from './wordRace';
import { connectDrawGuess } from './drawGuess';

/**
 * Minimal socket.io server over MSW's WebSocket interception:
 * - `/chat`: handshake, `joinedRoom`, `sendMessage` → ack and `newMessage`, and a canned partner
 *   reply. `window.mockChatFailure('RATE_LIMITED')` makes the next message fail with that code;
 *   `'NO_ANSWER'` saves it without an ack, `'LOST'` drops it;
 * - `/games`: the word race against a bot (./wordRace.ts), events answered with acks, and the
 *   draw-guess live events (./drawGuess.ts);
 * - `/live`: server → client signals (backend #16); the partner's chat reply sends `newMessage`
 *   and `unreadCount`, and `window.mockLive(event, payload)` sends any other from the console.
 * Like the backend, it refuses a bad token in the handshake (`connect_error` with `data.code`)
 * and refuses the default namespace. Namespaces share one connection (socket.io multiplexing).
 *
 * Wire format (Engine.IO v4 + Socket.IO v5): `0{…}` open, `2`/`3` ping/pong,
 * `40/chat,{…}` connect, `44/chat,{…}` connect error, `42/chat,[event, data]` event,
 * `42/games,7[event, data]` event expecting ack 7, `43/games,7[reply]` the ack.
 */
const PING_INTERVAL = 25_000;
// socket.io-client connects to `ws://<page origin>/socket.io/?EIO=4&transport=websocket`.
// MSW drops the `/socket.io/` prefix before matching, so the link is the origin root.
const chat = ws.link(`${location.origin.replace(/^http/, 'ws')}/`);

const REPLIES = ['Haha, aynen 😄', 'Teslimat için kampüste buluşalım mı?', 'Çok tatlısın 🎄', 'Tamamdır!'];

let nextId = 1000;

/** Changes with `window.mockMatchChanged()`. */
let chatMatchId = 'mock-match';
const chatClients = new Set<() => void>();

/** Gives the user a new partner like re-matching does: an empty chat, and every signal about it. */
export function mockMatchChanged(): void {
  chatMatchId = `mock-match-${nextId++}`;
  db.messages.length = 0;
  chatClients.forEach((close) => close());
  chatClients.clear();
  emitMockLive('matchChanged');
}

/** What happens to the next chat message instead of being saved and answered. */
let nextChatFailure: string | null = null;
export function setMockChatFailure(code = 'DB_SAVE_ERROR'): void {
  nextChatFailure = code;
}

const CHAT_NAMESPACE = '/chat';
const GAMES_NAMESPACE = '/games';
const LIVE_NAMESPACE = '/live';

/** Open `/live` connections (one per tab). */
const liveClients = new Set<(event: string, data: unknown) => void>();

/** Sends a `/live` event to every connected mock client. */
export function emitMockLive(event: string, data: unknown = {}): void {
  liveClients.forEach((send) => send(event, data));
}

/** Splits `/chat,{…}` into the namespace and the JSON payload; no prefix means `/`. */
function splitPacket(rest: string): { namespace: string; payload: string } {
  if (!rest.startsWith('/')) return { namespace: '/', payload: rest };
  const comma = rest.indexOf(',');
  return comma === -1
    ? { namespace: rest, payload: '' }
    : { namespace: rest.slice(0, comma), payload: rest.slice(comma + 1) };
}

export const socketHandlers = [
  chat.addEventListener('connection', ({ client, server }) => {
    // The root link also catches other sockets on this origin (Vite HMR reconnects): pass them on.
    if (!client.url.pathname.startsWith('/socket.io/')) {
      server.connect();
      return;
    }
    const sendTo = (namespace: string) => (event: string, data: unknown) =>
      client.send(`42${namespace},${JSON.stringify([event, data])}`);
    const send = sendTo(CHAT_NAMESPACE);
    let closeGames: (() => void) | null = null;
    const closeChat = () => {
      send('error', { code: 'MATCH_CHANGED', message: 'Your match has changed. Please reconnect.' });
      client.send(`41${CHAT_NAMESPACE},`);
    };
    const sendLive = sendTo(LIVE_NAMESPACE);
    const refuse = (namespace: string, code: string, message: string) =>
      client.send(
        `44${namespace === '/' ? '' : `${namespace},`}${JSON.stringify({ message, data: { code, message } })}`
      );

    client.send(
      `0${JSON.stringify({ sid: `mock-${Date.now()}`, upgrades: [], pingInterval: PING_INTERVAL, pingTimeout: 20_000, maxPayload: 1e6 })}`
    );
    const ping = setInterval(() => client.send('2'), PING_INTERVAL);
    client.addEventListener('close', () => {
      clearInterval(ping);
      closeGames?.();
      chatClients.delete(closeChat);
      liveClients.delete(sendLive);
    });

    client.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return;
      const packet = event.data;

      if (packet.startsWith('40')) {
        const { namespace, payload } = splitPacket(packet.slice(2));
        if (namespace !== CHAT_NAMESPACE && namespace !== GAMES_NAMESPACE && namespace !== LIVE_NAMESPACE) {
          refuse(namespace, 'NAMESPACE_REQUIRED', 'Connect to a feature namespace such as /chat.');
          return;
        }
        const auth = (payload ? JSON.parse(payload) : {}) as { accessToken?: string };
        if (!auth.accessToken) {
          refuse(namespace, 'NO_ACCESS_TOKEN', 'No access token provided.');
          return;
        }
        if (auth.accessToken !== ACCESS_TOKEN) {
          refuse(namespace, 'UNAUTHORIZED', 'Invalid access token.');
          return;
        }
        if (namespace === LIVE_NAMESPACE) {
          // No phase rule, like the backend.
          client.send(`40${LIVE_NAMESPACE},${JSON.stringify({ sid: `mock-live-${Date.now()}` })}`);
          liveClients.add(sendLive);
          return;
        }
        if (namespace === GAMES_NAMESPACE) {
          const phase = getPhase();
          if (phase !== 'MATCHED_PHASE' && phase !== 'DELIVERY_AND_CHAT_PHASE') {
            refuse(namespace, 'PHASE_NOT_OPEN', 'Games open after matching.');
            return;
          }
          client.send(`40${GAMES_NAMESPACE},${JSON.stringify({ sid: `mock-games-${Date.now()}` })}`);
          closeGames?.();
          const closeWordRace = connectWordRace(sendTo(GAMES_NAMESPACE));
          const closeDrawGuess = connectDrawGuess(sendTo(GAMES_NAMESPACE));
          closeGames = () => {
            closeWordRace();
            closeDrawGuess();
          };
          return;
        }
        client.send(`40${CHAT_NAMESPACE},${JSON.stringify({ sid: `mock-sock-${Date.now()}` })}`);
        chatClients.add(closeChat);
        send('joinedRoom', { matchId: chatMatchId });
        return;
      }

      // The client left a namespace (`41/games,`).
      if (packet.startsWith('41')) {
        const { namespace } = splitPacket(packet.slice(2));
        if (namespace === GAMES_NAMESPACE) {
          closeGames?.();
          closeGames = null;
        }
        if (namespace === CHAT_NAMESPACE) chatClients.delete(closeChat);
        if (namespace === LIVE_NAMESPACE) liveClients.delete(sendLive);
        return;
      }

      if (packet.startsWith('42')) {
        const { namespace, payload } = splitPacket(packet.slice(2));
        if (namespace === GAMES_NAMESPACE) {
          const ackId = /^\d+/.exec(payload)?.[0] ?? '';
          const [name, data] = JSON.parse(payload.slice(ackId.length)) as [string, Record<string, unknown>?];
          const reply = handleWordRaceEvent(name, data ?? {});
          if (ackId) client.send(`43${GAMES_NAMESPACE},${ackId}${JSON.stringify([reply])}`);
          else client.send(`42${GAMES_NAMESPACE},${JSON.stringify([`${name}:result`, reply])}`);
          return;
        }
        if (namespace !== CHAT_NAMESPACE) return;
        const ackId = /^\d+/.exec(payload)?.[0] ?? '';
        const [name, data] = JSON.parse(payload.slice(ackId.length)) as [string, { content?: string }];
        if (name !== 'sendMessage') return;
        // Like the backend (#21): with an ack the answer goes there, without one only errors do.
        const ack = (reply: unknown) => client.send(`43${CHAT_NAMESPACE},${ackId}${JSON.stringify([reply])}`);
        const failure = nextChatFailure;
        nextChatFailure = null;
        if (failure === 'LOST') return;
        const invalid = !data?.content?.trim() || data.content.trim().length > 5000;
        if (invalid || (failure && failure !== 'NO_ANSWER')) {
          const error = { code: invalid ? 'INVALID_MESSAGE_DATA' : failure, message: 'Message refused.' };
          if (ackId) ack({ error });
          else send('error', error);
          return;
        }

        const mine: ChatMessage = {
          id: `m${nextId++}`,
          senderId: db.user.id,
          content: data.content!.trim(),
          createdAt: new Date().toISOString(),
        };
        db.messages.push(mine);
        db.chatReadAt = Date.now(); // like the backend: sending marks the chat read
        if (ackId && failure !== 'NO_ANSWER') ack({ ok: true, message: mine });
        send('newMessage', mine);

        setTimeout(() => {
          const reply: ChatMessage = {
            id: `m${nextId++}`,
            senderId: db.partnerId,
            content: REPLIES[nextId % REPLIES.length],
            createdAt: new Date().toISOString(),
          };
          db.messages.push(reply);
          send('newMessage', reply);
          emitMockLive('newMessage', { matchId: chatMatchId });
          emitMockLive('unreadCount', {
            count: db.messages.filter(
              (m) => m.senderId === db.partnerId && Date.parse(m.createdAt) > db.chatReadAt
            ).length,
          });
        }, 1500);
      }
      // `3` (pong) and anything else: nothing to do.
    });
  }),
];
