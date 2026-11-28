import { ws } from 'msw';
import type { ChatMessage } from '../api/types';
import { ACCESS_TOKEN, db } from './state';

/**
 * Minimal socket.io server over MSW's WebSocket interception, enough for the chat page:
 * handshake, `joinedRoom`, `sendMessage` → `newMessage`, and a canned partner reply.
 *
 * Wire format (Engine.IO v4 + Socket.IO v5): `0{…}` open, `2`/`3` ping/pong,
 * `40{…}` connect, `42[event, data]` event.
 */
const PING_INTERVAL = 25_000;
// socket.io-client connects to `ws://<page origin>/socket.io/?EIO=4&transport=websocket`.
// MSW drops the `/socket.io/` prefix before matching, so the link is the origin root.
const chat = ws.link(`${location.origin.replace(/^http/, 'ws')}/`);

const REPLIES = ['Haha, aynen 😄', 'Teslimat için kampüste buluşalım mı?', 'Çok tatlısın 🎄', 'Tamamdır!'];

let nextId = 1000;

export const socketHandlers = [
  chat.addEventListener('connection', ({ client, server }) => {
    // The root link also catches other sockets on this origin (Vite HMR reconnects): pass them on.
    if (!client.url.pathname.startsWith('/socket.io/')) {
      server.connect();
      return;
    }
    const send = (event: string, data: unknown) => client.send(`42${JSON.stringify([event, data])}`);

    client.send(
      `0${JSON.stringify({ sid: `mock-${Date.now()}`, upgrades: [], pingInterval: PING_INTERVAL, pingTimeout: 20_000, maxPayload: 1e6 })}`
    );
    const ping = setInterval(() => client.send('2'), PING_INTERVAL);
    client.addEventListener('close', () => clearInterval(ping));

    client.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return;
      const packet = event.data;

      if (packet.startsWith('40')) {
        const auth = packet.length > 2 ? (JSON.parse(packet.slice(2)) as { accessToken?: string }) : {};
        client.send(`40${JSON.stringify({ sid: `mock-sock-${Date.now()}` })}`);
        if (auth.accessToken !== ACCESS_TOKEN) {
          send('error', { code: 'UNAUTHORIZED', message: 'Geçersiz token' });
          return;
        }
        send('joinedRoom', { matchId: 'mock-match' });
        return;
      }

      if (packet.startsWith('42')) {
        const [name, data] = JSON.parse(packet.slice(2)) as [string, { content?: string }];
        if (name !== 'sendMessage' || !data?.content?.trim()) return;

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
