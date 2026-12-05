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
  emit: vi.fn(),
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
      emit: fake.emit,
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
  fake.emit.mockReset();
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

  it('sends a trimmed message once and clears the input', async () => {
    await renderChat();
    const input = screen.getByRole('textbox', { name: 'Mesajın' });
    await userEvent.type(input, '  merhaba  ');
    await userEvent.click(screen.getByRole('button', { name: 'Mesaj gönder' }));
    expect(fake.emit).toHaveBeenCalledTimes(1);
    expect(fake.emit).toHaveBeenCalledWith('sendMessage', { content: 'merhaba' });
    expect(input).toHaveValue('');
  });

  it('shows a rejected message error and puts the text back', async () => {
    await renderChat();
    const input = screen.getByRole('textbox', { name: 'Mesajın' });
    await userEvent.type(input, 'çok hızlı{Enter}');
    expect(input).toHaveValue('');
    serverSends('error', { code: 'RATE_LIMITED', message: 'slow down' });
    expect(screen.getByRole('alert')).toHaveTextContent('Çok hızlı mesaj gönderiyorsun');
    expect(input).toHaveValue('çok hızlı');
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
