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

  it('connects to the /chat namespace', () => {
    setAccessToken('token');
    createChatSocket();
    expect(vi.mocked(io).mock.calls[0][0]).toBe('/chat');
  });

  const refusal = (code: string) => Object.assign(new Error(code), { data: { code, message: code } });

  it('refreshes once and reconnects when the server refuses the token', async () => {
    setAccessToken('expired');
    vi.mocked(refreshSession).mockResolvedValue(true);
    createChatSocket();

    handlers.connect_error(refusal('UNAUTHORIZED'));
    await flush();
    handlers.connect_error(refusal('UNAUTHORIZED'));
    await flush();

    expect(refreshSession).toHaveBeenCalledOnce();
    expect(fakeSocket.connect).toHaveBeenCalledOnce();
  });

  it('retries again after a successful join', async () => {
    setAccessToken('token');
    vi.mocked(refreshSession).mockResolvedValue(true);
    createChatSocket();

    handlers.connect_error(refusal('NO_ACCESS_TOKEN'));
    await flush();
    handlers.joinedRoom();
    handlers.connect_error(refusal('UNAUTHORIZED'));
    await flush();

    expect(refreshSession).toHaveBeenCalledTimes(2);
  });

  it('leaves transport errors to socket.io retries', async () => {
    setAccessToken('token');
    fakeSocket.active = true;
    createChatSocket();

    handlers.connect_error(new Error('xhr poll error'));
    await flush();

    expect(refreshSession).not.toHaveBeenCalled();
  });

  it.each(['PHASE_NOT_OPEN', 'MATCH_NOT_FOUND', 'ACCOUNT_SUSPENDED'])(
    'does not refresh for %s',
    async (code) => {
      setAccessToken('token');
      createChatSocket();

      handlers.connect_error(refusal(code));
      await flush();

      expect(refreshSession).not.toHaveBeenCalled();
    }
  );
});

describe('normalizeChatError', () => {
  it('reads the code from a connect_error', () => {
    expect(normalizeChatError(refusalLike('PHASE_NOT_OPEN'))).toEqual({
      code: 'PHASE_NOT_OPEN',
      message: 'closed',
    });
  });

  it('reads an error event', () => {
    expect(normalizeChatError({ code: 'DB_SAVE_ERROR', message: 'Message not saved.' })).toEqual({
      code: 'DB_SAVE_ERROR',
      message: 'Message not saved.',
    });
  });

  it('falls back to UNKNOWN_ERROR for transport errors', () => {
    expect(normalizeChatError(new Error('websocket error')).code).toBe('UNKNOWN_ERROR');
  });
});

const refusalLike = (code: string) => Object.assign(new Error(code), { data: { code, message: 'closed' } });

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
