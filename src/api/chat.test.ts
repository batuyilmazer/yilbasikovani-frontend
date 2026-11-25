import { beforeEach, describe, expect, it, vi } from 'vitest';
import { io } from 'socket.io-client';
import { clearAccessToken, refreshSession, setAccessToken } from './apiFetch';
import { createChatSocket } from './chat';

type Handler = () => void;
type AuthCallback = (cb: (data: object) => void) => void;

const handlers: Record<string, Handler> = {};
const fakeSocket = {
  active: false,
  on: vi.fn((event: string, handler: Handler) => {
    handlers[event] = handler;
  }),
  connect: vi.fn(),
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
});
