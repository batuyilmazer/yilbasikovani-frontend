import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  disableNotifications,
  enableNotifications,
  getNotificationState,
  isNotificationWanted,
  showLocalNotification,
} from './notifications';
import { resetNotificationPreferences, setNotificationPreferences } from './preferencesStore';

const showNotification = vi.fn(() => Promise.resolve());
let permission: NotificationPermission = 'default';
const requestPermission = vi.fn(() => Promise.resolve(permission));

function installNotificationApi() {
  const NotificationStub = Object.defineProperties(vi.fn(), {
    permission: { get: () => permission },
    requestPermission: { value: requestPermission },
  });
  vi.stubGlobal('Notification', NotificationStub);
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: () => Promise.resolve({ showNotification }) },
  });
}

beforeEach(() => {
  permission = 'default';
  localStorage.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'serviceWorker');
});

describe('notifications', () => {
  it('is unsupported without the Notification API', () => {
    expect(getNotificationState()).toBe('unsupported');
  });

  it('turns on after permission is granted (push not enabled in this build)', async () => {
    installNotificationApi();
    expect(getNotificationState()).toBe('off');

    requestPermission.mockImplementationOnce(() => {
      permission = 'granted';
      return Promise.resolve(permission);
    });
    await expect(enableNotifications()).resolves.toEqual({ state: 'on', push: 'unavailable' });
    expect(getNotificationState()).toBe('on');
  });

  it('reports a denied permission', async () => {
    installNotificationApi();
    permission = 'denied';
    await expect(enableNotifications()).resolves.toMatchObject({ state: 'denied' });
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it('shows local notifications only while turned on', async () => {
    installNotificationApi();
    permission = 'granted';
    const notification = { title: 'Eşleşmen hazır!', body: 'x', tag: 'match-ready', url: '/match' };

    await showLocalNotification(notification);
    expect(showNotification).not.toHaveBeenCalled();

    await enableNotifications();
    await showLocalNotification(notification);
    expect(showNotification).toHaveBeenCalledWith(
      'Eşleşmen hazır!',
      expect.objectContaining({ tag: 'match-ready', data: { url: '/match' } })
    );

    await disableNotifications();
    expect(getNotificationState()).toBe('off');
  });
});

describe('notification preferences', () => {
  afterEach(() => resetNotificationPreferences());

  it('does not show a local notification of a type the user turned off', async () => {
    installNotificationApi();
    permission = 'granted';
    await enableNotifications();
    setNotificationPreferences('u1', {
      announcements: true,
      matchReady: false,
      chatOpened: true,
      newMessage: true,
      gameInvites: true,
    });
    const base = { title: 'x', body: 'x', tag: 'match-ready', url: '/match' };

    await showLocalNotification({ ...base, type: 'matchReady' });
    expect(showNotification).not.toHaveBeenCalled();

    await showLocalNotification({ ...base, type: 'chatOpened' });
    await showLocalNotification(base); // no type: always shown
    expect(showNotification).toHaveBeenCalledTimes(2);
  });

  it('shows every type until the preferences are known', () => {
    expect(isNotificationWanted({ type: 'newMessage' })).toBe(true);
  });
});
