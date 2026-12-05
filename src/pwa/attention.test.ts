import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setVisibility } from '../test/visibility';
import {
  clearAttention,
  notifyInBackground,
  startClearingAttentionWhenVisible,
  unseenCount,
} from './attention';
import { isNotificationWanted, showLocalNotification } from './notifications';

vi.mock('./notifications', () => ({
  showLocalNotification: vi.fn(),
  isNotificationWanted: vi.fn(() => true),
}));

const setAppBadge = vi.fn(() => Promise.resolve());
const clearAppBadge = vi.fn(() => Promise.resolve());
const notification = { title: 'Yeni mesaj', body: 'x', tag: 'chat', url: '/chat' };

beforeEach(() => {
  Object.assign(navigator, { setAppBadge, clearAppBadge });
  clearAttention();
  vi.clearAllMocks();
});

afterEach(() => {
  setVisibility('visible', { dispatch: false });
});

describe('notifyInBackground', () => {
  it('does nothing while the app is visible', () => {
    setVisibility('visible', { dispatch: false });
    notifyInBackground(notification);
    expect(setAppBadge).not.toHaveBeenCalled();
    expect(showLocalNotification).not.toHaveBeenCalled();
  });

  it('skips a type the user turned off: no badge, no notification', () => {
    setVisibility('hidden', { dispatch: false });
    vi.mocked(isNotificationWanted).mockReturnValueOnce(false);
    notifyInBackground({ ...notification, type: 'newMessage' });
    expect(setAppBadge).not.toHaveBeenCalled();
    expect(showLocalNotification).not.toHaveBeenCalled();
  });

  it('counts on the badge and notifies while hidden', () => {
    setVisibility('hidden', { dispatch: false });
    notifyInBackground(notification);
    notifyInBackground(notification);
    expect(setAppBadge).toHaveBeenLastCalledWith(2);
    expect(showLocalNotification).toHaveBeenCalledWith(notification);
    expect(unseenCount()).toBe(2);
  });

  it('clears the badge when the app comes back', () => {
    const stop = startClearingAttentionWhenVisible();
    setVisibility('hidden');
    notifyInBackground(notification);
    clearAppBadge.mockClear();

    setVisibility('visible');

    expect(clearAppBadge).toHaveBeenCalled();
    expect(unseenCount()).toBe(0);
    stop();
  });
});
