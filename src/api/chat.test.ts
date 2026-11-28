import { beforeEach, describe, expect, it, vi } from 'vitest';
import { io } from 'socket.io-client';
import { clearAccessToken, refreshSession, setAccessToken } from './apiFetch';
import { createChatSocket, mergeChatMessages, normalizeChatError } from './chat';

type Handler = (...args: unknown[]) => void;
type AuthCallback = (cb: (data: object) => void) => void;

const handlers: Record<string, Handler> = {};
const fakeSocket = {
  active: false,
  on: vi.fn((event: string, handler: Handler) => {
    handlers[event] = handler;
  }),
  connected: false,
  connect: vi.fn(),
  disconnect: vi.fn(),
};

vi.mock('socket.io-client', () => ({ io: vi.fn(() => fakeSocket) }));
vi.mock('./apiFetch', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./apiFetch')>();
  return { ...actual, refreshSession: vi.fn() };
});

const authOption = () => (vi.mocked(io).mock.calls[0][1] as { auth: AuthCallback }).auth;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  vi.clearAllMocks();
  fakeSocket.active = false;
  fakeSocket.connected = false;
  clearAccessToken();
});

describe('createChatSocket', () => {
  it('refuses to connect without a token', () => {
    expect(() => createChatSocket()).toThrow(/Access token/);
  });

  it('sends the current token on every connection attempt', () => {
    setAccessToken('first');
    createChatSocket();
    const auth = authOption();

    const sent: object[] = [];
    auth((data) => sent.push(data));
    setAccessToken('second');
    auth((data) => sent.push(data));

    expect(sent).toEqual([{ accessToken: 'first' }, { accessToken: 'second' }]);
  });

  it('refreshes once and reconnects when the server refuses the handshake', async () => {
    setAccessToken('expired');
    vi.mocked(refreshSession).mockResolvedValue(true);
    createChatSocket();

    handlers.connect_error();
    await flush();
    handlers.connect_error();
    await flush();

    expect(refreshSession).toHaveBeenCalledOnce();
    expect(fakeSocket.connect).toHaveBeenCalledOnce();
  });

  it('leaves transport errors to socket.io retries', async () => {
    setAccessToken('token');
    fakeSocket.active = true;
    createChatSocket();

    handlers.connect_error();
    await flush();

    expect(refreshSession).not.toHaveBeenCalled();
  });

  it('refreshes once and reconnects when the server rejects the token after connecting', async () => {
    setAccessToken('expired');
    vi.mocked(refreshSession).mockResolvedValue(true);
    createChatSocket();

    handlers.connect();
    handlers.error({ code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' });
    await flush();
    handlers.connect();
    handlers.error({ code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' });
    await flush();

    expect(refreshSession).toHaveBeenCalledOnce();
    expect(fakeSocket.connect).toHaveBeenCalledOnce();
  });

  it('retries again after a successful join', async () => {
    setAccessToken('token');
    vi.mocked(refreshSession).mockResolvedValue(true);
    createChatSocket();

    handlers.error({ code: 'UNAUTHORIZED', message: 'x' });
    await flush();
    handlers.joinedRoom();
    handlers.connect();
    handlers.error({ code: 'UNAUTHORIZED', message: 'x' });
    await flush();

    expect(refreshSession).toHaveBeenCalledTimes(2);
  });

  it('does not refresh for phase or message errors', async () => {
    setAccessToken('token');
    createChatSocket();

    handlers.error({ code: 'PHASE_NOT_OPEN', message: 'closed' });
    handlers.joinedRoom();
    handlers.error({ code: 'UNAUTHORIZED', message: 'x' });
    await flush();

    expect(refreshSession).not.toHaveBeenCalled();
  });
});

describe('normalizeChatError', () => {
  it('swaps a code sent in the message field', () => {
    expect(normalizeChatError({ code: 'No access token provided', message: 'NO_ACCESS_TOKEN' })).toEqual({
      code: 'NO_ACCESS_TOKEN',
      message: 'No access token provided',
    });
    expect(normalizeChatError({ code: 'DB_SAVE_ERROR', message: 'Message not saved.' })).toEqual({
      code: 'DB_SAVE_ERROR',
      message: 'Message not saved.',
    });
  });
});

describe('mergeChatMessages', () => {
  const message = (id: string, createdAt: string) => ({ id, content: id, senderId: 's', createdAt });
  const a = message('a', '2026-12-21T10:00:00.000Z');
  const b = message('b', '2026-12-21T10:01:00.000Z');
  const c = message('c', '2026-12-21T10:02:00.000Z');

  it('adds new messages in send order and drops duplicates', () => {
    expect(mergeChatMessages([a, c], [b, c]).map((m) => m.id)).toEqual(['a', 'b', 'c']);
  });

  it('returns the same array when nothing is new', () => {
    const current = [a, b];
    expect(mergeChatMessages(current, [b])).toBe(current);
  });
});
