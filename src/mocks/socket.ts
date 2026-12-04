import { ws } from 'msw';
import type { ChatMessage } from '../api/types';
import { ACCESS_TOKEN, db } from './state';

/**
 * Minimal socket.io server over MSW's WebSocket interception, enough for the chat page:
 * the `/chat` namespace handshake, `joinedRoom`, `sendMessage` → `newMessage`, and a canned
 * partner reply. Like the backend, it refuses a bad token in the handshake (`connect_error`
 * with `data.code`) and refuses the default namespace.
 *
 * Wire format (Engine.IO v4 + Socket.IO v5): `0{…}` open, `2`/`3` ping/pong,
 * `40/chat,{…}` connect, `44/chat,{…}` connect error, `42/chat,[event, data]` event.
 */
const PING_INTERVAL = 25_000;
// socket.io-client connects to `ws://<page origin>/socket.io/?EIO=4&transport=websocket`.
// MSW drops the `/socket.io/` prefix before matching, so the link is the origin root.
const chat = ws.link(`${location.origin.replace(/^http/, 'ws')}/`);

const REPLIES = ['Haha, aynen 😄', 'Teslimat için kampüste buluşalım mı?', 'Çok tatlısın 🎄', 'Tamamdır!'];

let nextId = 1000;

const CHAT_NAMESPACE = '/chat';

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
    const send = (event: string, data: unknown) =>
      client.send(`42${CHAT_NAMESPACE},${JSON.stringify([event, data])}`);
    const refuse = (namespace: string, code: string, message: string) =>
      client.send(
        `44${namespace === '/' ? '' : `${namespace},`}${JSON.stringify({ message, data: { code, message } })}`
      );

    client.send(
      `0${JSON.stringify({ sid: `mock-${Date.now()}`, upgrades: [], pingInterval: PING_INTERVAL, pingTimeout: 20_000, maxPayload: 1e6 })}`
    );
    const ping = setInterval(() => client.send('2'), PING_INTERVAL);
    client.addEventListener('close', () => clearInterval(ping));

    client.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return;
      const packet = event.data;

      if (packet.startsWith('40')) {
        const { namespace, payload } = splitPacket(packet.slice(2));
        if (namespace !== CHAT_NAMESPACE) {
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
        client.send(`40${CHAT_NAMESPACE},${JSON.stringify({ sid: `mock-sock-${Date.now()}` })}`);
        send('joinedRoom', { matchId: 'mock-match' });
        return;
      }

      if (packet.startsWith('42')) {
        const { namespace, payload } = splitPacket(packet.slice(2));
        if (namespace !== CHAT_NAMESPACE) return;
        const [name, data] = JSON.parse(payload) as [string, { content?: string }];
        if (name !== 'sendMessage') return;
        if (!data?.content?.trim() || data.content.trim().length > 5000) {
          send('error', { code: 'INVALID_MESSAGE_DATA', message: 'Invalid message data.' });
          return;
        }

        const mine: ChatMessage = {
          id: `m${nextId++}`,
          senderId: db.user.id,
          content: data.content.trim(),
          createdAt: new Date().toISOString(),
        };
        db.messages.push(mine);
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
        }, 1500);
      }
      // `3` (pong) and anything else: nothing to do.
    });
  }),
];
