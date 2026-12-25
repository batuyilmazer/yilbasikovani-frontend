import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiException, apiFetch } from '../api/apiFetch';
import { getChatMessages } from '../api/chat';
import type { ChatMessage, ChatMessagesResponse } from '../api/types';
import { CHAT_NOTICE } from '../config/event';
import Chat from './Chat';

type Handler = (payload?: unknown) => void;

const fake = vi.hoisted(() => ({
  handlers: new Map<string, Handler>(),
  /** Answers `sendMessage`; the default never answers. */
  emitWithAck: vi.fn<(event: string, data: unknown) => Promise<unknown>>(),
  connected: false,
}));

vi.mock('../api/chat', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/chat')>();
  return {
    ...actual,
    getChatMessages: vi.fn(),
    markChatRead: vi.fn().mockResolvedValue(undefined),
    createChatSocket: () => ({
      on: (event: string, handler: Handler) => fake.handlers.set(event, handler),
      timeout: () => ({ emitWithAck: fake.emitWithAck }),
      removeAllListeners: vi.fn(),
      disconnect: vi.fn(),
      connect: vi.fn(),
      get connected() {
        return fake.connected;
      },
      active: true,
    }),
  };
});
vi.mock('../api/apiFetch', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/apiFetch')>()),
  apiFetch: vi.fn(),
}));
vi.mock('../contexts/useAuth', () => ({
  useAuth: () => ({ user: { id: 'me', participant: { firstName: 'A' } }, isOfflineSession: false }),
}));
vi.mock('../status/useAppStatus', () => ({
  useAppStatus: () => ({ phase: 'DELIVERY_AND_CHAT_PHASE', loading: false, error: null }),
}));
vi.mock('../pwa/attention', () => ({ notifyInBackground: vi.fn() }));

const message = (id: string, senderId: string, createdAt = '2026-12-05T10:00:00.000Z'): ChatMessage => ({
  id,
  senderId,
  content: `mesaj ${id}`,
  createdAt,
});

const page = (messages: ChatMessage[], hasMore = false): ChatMessagesResponse => ({
  messages,
  pagination: { total: messages.length, limit: 100, offset: 0, hasMore },
});

/** Fires a socket event as the server would. */
const serverSends = (event: string, payload?: unknown) => act(() => fake.handlers.get(event)?.(payload));

async function renderChat() {
  render(
    <MemoryRouter>
      <Chat />
    </MemoryRouter>
  );
  await screen.findByRole('heading', { name: 'Mesajlaşma' });
  fake.connected = true;
  serverSends('connect');
}

beforeEach(() => {
  fake.handlers.clear();
  fake.emitWithAck.mockReset().mockReturnValue(new Promise(() => {}));
  fake.connected = false;
  vi.mocked(apiFetch).mockReset().mockResolvedValue({});
  localStorage.clear();
  sessionStorage.setItem(CHAT_NOTICE.storageKey, 'true');
  Element.prototype.scrollTo = vi.fn();
  vi.mocked(getChatMessages)
    .mockReset()
    .mockResolvedValue(page([message('1', 'partner')]));
});

describe('Chat', () => {
  it('shows the history', async () => {
    await renderChat();
    expect(screen.getByText('mesaj 1')).toBeInTheDocument();
    expect(screen.getByText('Eşleştiğin Kişi')).toBeInTheDocument();
  });

  it('shows a message as sending until the ack, then as the saved one', async () => {
    let answer: (reply: unknown) => void = () => {};
    fake.emitWithAck.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await renderChat();
    const input = screen.getByRole('textbox', { name: 'Mesajın' });
    await userEvent.type(input, '  merhaba  ');
    await userEvent.click(screen.getByRole('button', { name: 'Mesaj gönder' }));
    expect(fake.emitWithAck).toHaveBeenCalledTimes(1);
    expect(fake.emitWithAck).toHaveBeenCalledWith('sendMessage', { content: 'merhaba' });
    expect(input).toHaveValue('');
    expect(screen.getByText('merhaba')).toBeInTheDocument();
    expect(screen.getByText('Gönderiliyor...')).toBeInTheDocument();

    const saved = { ...message('9', 'me', '2026-12-05T10:09:00.000Z'), content: 'merhaba' };
    await act(async () => {
      answer({ ok: true, message: saved });
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(screen.queryByText('Gönderiliyor...')).not.toBeInTheDocument());
    // The server also sends it to the whole room.
    serverSends('newMessage', saved);
    expect(screen.getAllByText('merhaba')).toHaveLength(1);
  });

  it('keeps a refused message with the reason and sends it again on demand', async () => {
    fake.emitWithAck.mockResolvedValueOnce({ error: { code: 'RATE_LIMITED', message: 'slow down' } });
    await renderChat();
    await userEvent.type(screen.getByRole('textbox', { name: 'Mesajın' }), 'çok hızlı{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Gönderilemedi. Çok hızlı mesaj gönderiyorsun'
    );

    await userEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }));
    expect(fake.emitWithAck).toHaveBeenCalledTimes(2);
    expect(fake.emitWithAck).toHaveBeenLastCalledWith('sendMessage', { content: 'çok hızlı' });
    expect(screen.getByText('Gönderiliyor...')).toBeInTheDocument();
  });

  it('removes a failed message on demand', async () => {
    fake.emitWithAck.mockRejectedValueOnce(new Error('timeout'));
    await renderChat();
    await userEvent.type(screen.getByRole('textbox', { name: 'Mesajın' }), 'kayıp{Enter}');
    await userEvent.click(await screen.findByRole('button', { name: 'Sil' }));
    expect(screen.queryByText('kayıp')).not.toBeInTheDocument();
  });

  it('shows no failure when the message arrives although the ack did not', async () => {
    fake.emitWithAck.mockRejectedValueOnce(new Error('timeout'));
    await renderChat();
    await userEvent.type(screen.getByRole('textbox', { name: 'Mesajın' }), 'geldi{Enter}');
    expect(await screen.findByText(/Sunucudan cevap gelmedi/)).toBeInTheDocument();
    serverSends('newMessage', { ...message('9', 'me', '2026-12-05T10:09:00.000Z'), content: 'geldi' });
    expect(screen.queryByText(/Gönderilemedi/)).not.toBeInTheDocument();
    expect(screen.getAllByText('geldi')).toHaveLength(1);
  });

  it('keeps the reason when the server closes the connection after refusing a message', async () => {
    fake.emitWithAck.mockResolvedValueOnce({ error: { code: 'ACCOUNT_SUSPENDED', message: 'suspended' } });
    await renderChat();
    await userEvent.type(screen.getByRole('textbox', { name: 'Mesajın' }), 'selam{Enter}');
    await screen.findByText(/Gönderilemedi/);
    serverSends('disconnect', 'io server disconnect');
    expect(screen.getAllByText(/Hesabın askıya alındı/)).toHaveLength(2);
    expect(screen.queryByText(/Sayfayı yenileyip tekrar dene/)).not.toBeInTheDocument();
  });

  it('adds messages from the socket without duplicates', async () => {
    await renderChat();
    serverSends('newMessage', message('2', 'partner', '2026-12-05T10:01:00.000Z'));
    serverSends('newMessage', message('2', 'partner', '2026-12-05T10:01:00.000Z'));
    expect(screen.getAllByText('mesaj 2')).toHaveLength(1);
  });

  it('loads older messages on demand', async () => {
    vi.mocked(getChatMessages).mockResolvedValueOnce(
      page([message('5', 'partner', '2026-12-05T10:05:00.000Z')], true)
    );
    await renderChat();
    vi.mocked(getChatMessages).mockResolvedValueOnce({
      messages: [message('4', 'me', '2026-12-05T10:04:00.000Z')],
      pagination: { total: 2, limit: 100, offset: 1, hasMore: false },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Daha eski mesajlar' }));
    expect(await screen.findByText('mesaj 4')).toBeInTheDocument();
    expect(getChatMessages).toHaveBeenLastCalledWith(100, 1);
    expect(screen.queryByRole('button', { name: 'Daha eski mesajlar' })).not.toBeInTheDocument();
  });
});

describe('a new partner', () => {
  const failMessage = async (text: string) => {
    fake.emitWithAck.mockResolvedValueOnce({ error: { code: 'RATE_LIMITED', message: 'slow down' } });
    await userEvent.type(screen.getByRole('textbox', { name: 'Mesajın' }), `${text}{Enter}`);
    await screen.findByText(/Gönderilemedi/);
  };
  const newHistory = () =>
    vi.mocked(getChatMessages).mockResolvedValue(page([{ ...message('n1', 'new'), content: 'yeni eş' }]));
  const expectOnlyNewChat = async () => {
    expect(await screen.findByText('yeni eş')).toBeInTheDocument();
    expect(screen.queryByText('mesaj 1')).not.toBeInTheDocument();
    expect(screen.queryByText('eskiye')).not.toBeInTheDocument();
    expect(screen.getByText('Eşin değişti. Yeni eşinle sohbet açılıyor.')).toBeInTheDocument();
    serverSends('connect');
    serverSends('joinedRoom', { matchId: 'm2' });
    expect(screen.getByText('Eşin değişti. Artık yeni eşinle yazışıyorsun.')).toBeInTheDocument();
    expect(getChatMessages).toHaveBeenCalledTimes(2);
  };

  it('starts the chat over when the server says the match changed', async () => {
    await renderChat();
    serverSends('joinedRoom', { matchId: 'm1' });
    await failMessage('eskiye');
    newHistory();
    serverSends('error', { code: 'MATCH_CHANGED', message: 'changed' });
    await expectOnlyNewChat();
  });

  it('starts over when a reconnect joins another match', async () => {
    await renderChat();
    serverSends('joinedRoom', { matchId: 'm1' });
    await failMessage('eskiye');
    newHistory();
    serverSends('joinedRoom', { matchId: 'm2' });
    await expectOnlyNewChat();
  });

  it('starts over when a message is refused because the match changed', async () => {
    await renderChat();
    serverSends('joinedRoom', { matchId: 'm1' });
    newHistory();
    fake.emitWithAck.mockResolvedValueOnce({ error: { code: 'MATCH_CHANGED', message: 'changed' } });
    await userEvent.type(screen.getByRole('textbox', { name: 'Mesajın' }), 'eskiye{Enter}');
    await expectOnlyNewChat();
  });

  it('notices a change since the last visit, but not on the first visit or a plain reconnect', async () => {
    localStorage.setItem('chat:matchId:me', 'm1');
    await renderChat();
    serverSends('joinedRoom', { matchId: 'm1' });
    expect(screen.queryByText(/Eşin değişti/)).not.toBeInTheDocument();
    cleanup();

    localStorage.setItem('chat:matchId:me', 'm0');
    vi.mocked(getChatMessages).mockClear();
    await renderChat();
    newHistory();
    serverSends('joinedRoom', { matchId: 'm2' });
    await expectOnlyNewChat();
  });
});

describe('reporting messages', () => {
  const many = (count: number) =>
    Array.from({ length: count }, (_, i) =>
      message(`p${i}`, 'partner', `2026-12-05T10:${String(i).padStart(2, '0')}:00.000Z`)
    );
  const messageBox = (text: string) => screen.getByRole('checkbox', { name: new RegExp(`${text}$`) });

  it('reports the picked partner messages with a description', async () => {
    vi.mocked(getChatMessages).mockResolvedValue(
      page([...many(2), message('mine', 'me', '2026-12-05T11:00:00.000Z')])
    );
    await renderChat();
    await userEvent.click(screen.getByRole('button', { name: 'Mesaj bildir' }));
    // Own messages are not offered, nothing is picked yet and the input is out of the way.
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Bildir (0)' })).toBeDisabled();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

    await userEvent.click(messageBox('mesaj p1'));
    await userEvent.click(messageBox('mesaj p0'));
    expect(messageBox('mesaj p0')).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Bildir (2)' }));
    await userEvent.type(screen.getByRole('textbox', { name: /Açıklama/ }), ' rahatsız edici ');
    await userEvent.click(screen.getByRole('button', { name: 'Gönder' }));

    expect(apiFetch).toHaveBeenCalledWith('/match/report', {
      method: 'POST',
      body: { scope: 'CHAT', messageIds: ['p0', 'p1'], description: 'rahatsız edici' },
    });
    expect(await screen.findByText(/Bildirimin alındı/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tamam' }));
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Mesajın' })).toBeInTheDocument();
  });

  it('keeps the selection when the server refuses the report', async () => {
    vi.mocked(apiFetch).mockRejectedValue(new ApiException(409, 'REPORT_ALREADY_EXISTS', 'exists'));
    await renderChat();
    await userEvent.click(screen.getByRole('button', { name: 'Mesaj bildir' }));
    await userEvent.click(messageBox('mesaj 1'));
    await userEvent.click(screen.getByRole('button', { name: 'Bildir (1)' }));
    await userEvent.click(screen.getByRole('button', { name: 'Gönder' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('zaten incelenen bir bildirimin var');
    await userEvent.click(screen.getByRole('button', { name: 'Kapat' }));
    expect(messageBox('mesaj 1')).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Vazgeç' }));
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('stops at 20 messages', async () => {
    vi.mocked(getChatMessages).mockResolvedValue(page(many(21)));
    await renderChat();
    await userEvent.click(screen.getByRole('button', { name: 'Mesaj bildir' }));
    screen.getAllByRole('checkbox').forEach((box) => fireEvent.click(box));
    expect(screen.getByRole('button', { name: 'Bildir (20)' })).toBeInTheDocument();
    expect(screen.getByText('En fazla 20 mesaj bildirebilirsin.')).toBeInTheDocument();
    expect(messageBox('mesaj p20')).toHaveAttribute('aria-disabled', 'true');
    // Taking one out makes room again.
    fireEvent.click(messageBox('mesaj p0'));
    fireEvent.click(messageBox('mesaj p20'));
    expect(messageBox('mesaj p20')).toBeChecked();
  });

  it('opens a menu on a partner message to report it or copy its text', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    await renderChat();
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    fireEvent.contextMenu(screen.getByText('mesaj 1'));
    fireEvent.click(screen.getByRole('button', { name: 'Kopyala' }));
    expect(writeText).toHaveBeenCalledWith('mesaj 1');
    expect(await screen.findByRole('button', { name: 'Kopyalandı ✓' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Bildir' }));
    expect(messageBox('mesaj 1')).toBeChecked();
  });

  it('closes the menu on Escape and on a press elsewhere', async () => {
    await renderChat();
    const bubble = screen.getByText('mesaj 1');
    fireEvent.contextMenu(bubble);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'Kopyala' })).not.toBeInTheDocument();
    fireEvent.contextMenu(bubble);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('button', { name: 'Kopyala' })).not.toBeInTheDocument();
  });

  it('offers no reporting before the partner wrote anything', async () => {
    vi.mocked(getChatMessages).mockResolvedValue(page([message('1', 'me')]));
    await renderChat();
    expect(screen.queryByRole('button', { name: 'Mesaj bildir' })).not.toBeInTheDocument();
  });
});
