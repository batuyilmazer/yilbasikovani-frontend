import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiException } from '../api/apiFetch';
import { getNotificationPreferences, updateNotificationPreferences } from '../api/push';
import { apiFetch } from '../api/apiFetch';
import { refreshServerFeatures, resetServerFeatures } from '../status/serverFeatures';
import { NotificationPreferences } from './NotificationPreferences';
import { isNotificationTypeEnabled, resetNotificationPreferences } from './preferencesStore';

vi.mock('../hooks/useCanWrite', () => ({ useCanWrite: () => true }));
vi.mock('../contexts/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../api/push', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/push')>()),
  getNotificationPreferences: vi.fn(),
  updateNotificationPreferences: vi.fn(),
}));
vi.mock('../api/apiFetch', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/apiFetch')>()),
  apiFetch: vi.fn(),
}));

const allOn = {
  announcements: true,
  matchReady: true,
  chatOpened: true,
  newMessage: true,
  gameInvites: true,
};

async function withFeatures(features: Record<string, unknown>) {
  vi.mocked(apiFetch).mockResolvedValueOnce({ features });
  await refreshServerFeatures();
}

beforeEach(() => {
  vi.mocked(getNotificationPreferences).mockResolvedValue(allOn);
});

afterEach(() => {
  resetServerFeatures();
  resetNotificationPreferences();
  vi.clearAllMocks();
});

describe('NotificationPreferences', () => {
  it('renders nothing while push is not available', () => {
    const { container } = render(<NotificationPreferences />);
    expect(container).toBeEmptyDOMElement();
    expect(getNotificationPreferences).not.toHaveBeenCalled();
  });

  it('lists the preferences and hides game invites when the game is switched off', async () => {
    await withFeatures({
      push: { available: true },
      'game.wordRace': { available: false, code: 'FEATURE_DISABLED' },
    });
    render(<NotificationPreferences />);
    expect(await screen.findByRole('switch', { name: /Eşleşmen açıklandığında/ })).toBeChecked();
    expect(screen.getAllByRole('switch')).toHaveLength(6);
    // Types the server does not list yet (an older backend) count as on.
    expect(screen.getByRole('switch', { name: /Keşif sorularında yenilik/ })).toBeChecked();
    expect(screen.getByRole('switch', { name: /Etkinlik hatırlatmaları/ })).toBeChecked();
    expect(screen.queryByRole('switch', { name: /Oyun davetleri/ })).not.toBeInTheDocument();
  });

  it('shows game invites while the game only waits for its phase', async () => {
    await withFeatures({
      push: { available: true },
      'game.wordRace': { available: false, code: 'PHASE_NOT_OPEN' },
    });
    render(<NotificationPreferences />);
    expect(await screen.findByRole('switch', { name: /Oyun davetleri/ })).toBeInTheDocument();
  });

  it('saves a change and puts it back when saving fails', async () => {
    await withFeatures({ push: { available: true } });
    vi.mocked(updateNotificationPreferences).mockResolvedValueOnce({ ...allOn, newMessage: false });
    render(<NotificationPreferences />);
    const newMessage = await screen.findByRole('switch', { name: /Yeni mesaj geldiğinde/ });

    fireEvent.click(newMessage);
    expect(updateNotificationPreferences).toHaveBeenCalledWith({ newMessage: false });
    await waitFor(() => expect(newMessage).toBeEnabled());
    expect(newMessage).not.toBeChecked();
    expect(isNotificationTypeEnabled('newMessage')).toBe(false); // local notifications follow it too

    vi.mocked(updateNotificationPreferences).mockRejectedValueOnce(
      new ApiException(500, 'INTERNAL_SERVER_ERROR', 'boom')
    );
    fireEvent.click(newMessage);
    expect(await screen.findByRole('alert')).toHaveTextContent('Tercihin kaydedilemedi');
    expect(newMessage).not.toBeChecked();
    expect(isNotificationTypeEnabled('newMessage')).toBe(false);
  });
});
