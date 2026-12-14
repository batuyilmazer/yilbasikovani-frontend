import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
