import { useEffect } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth';
import { clearPersonalCache } from '../pwa/clearPersonalCache';
import { loadUserSnapshot, saveUserSnapshot } from '../pwa/userSnapshot';
import { ApiException, clearAccessToken, refreshSession, setAccessToken } from '../api/apiFetch';
import type { MeResponse, User } from '../api/types';
import { AuthProvider, OFFLINE_SESSION_RETRY_MS } from './AuthContext';
import { useAuth, type AuthContextType } from './useAuth';

vi.mock('../api/auth', () => ({
  loginApi: vi.fn(),
  registerApi: vi.fn(),
  getMe: vi.fn(),
  logoutApi: vi.fn(),
  refreshAccess: vi.fn(),
  deleteAccountApi: vi.fn(),
}));

vi.mock('../pwa/clearPersonalCache', () => ({ clearPersonalCache: vi.fn() }));

const api = vi.mocked(authApi);

const user: User = {
  id: 'u1',
  email: 'ayse@itu.edu.tr',
  emailVerified: true,
  participant: null,
};
const meResponse: MeResponse = { user, sessions: [] };

// Latest context value, captured after each render so tests can call login/logout.
const latest: { auth: AuthContextType | null } = { auth: null };
function Probe() {
  const auth = useAuth();
  useEffect(() => {
    latest.auth = auth;
  });
  return (
    <p data-testid="state">
      {auth.isLoading
        ? 'loading'
        : auth.isAuthenticated
          ? `in:${auth.user?.email}${auth.isOfflineSession ? ':offline' : ''}`
          : 'out'}
    </p>
  );
}

const renderProvider = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );

const state = () => screen.getByTestId('state').textContent;

const networkError = () => new TypeError('Failed to fetch');

beforeEach(() => {
  vi.resetAllMocks();
  clearAccessToken();
  localStorage.clear();
});

describe('AuthProvider', () => {
  it('ends unauthenticated when there is no token and refresh fails', async () => {
    api.refreshAccess.mockResolvedValue(null);

    renderProvider();

    expect(state()).toBe('loading');
    await waitFor(() => expect(state()).toBe('out'));
    expect(api.getMe).not.toHaveBeenCalled();
  });

  it('restores the session from the refresh cookie', async () => {
    api.refreshAccess.mockResolvedValue({ access: 'fresh' });
    api.getMe.mockResolvedValue(meResponse);

    renderProvider();

    await waitFor(() => expect(state()).toBe('in:ayse@itu.edu.tr'));
  });

  it('skips refresh when an access token is already in memory', async () => {
    setAccessToken('existing');
    api.getMe.mockResolvedValue(meResponse);

    renderProvider();

    await waitFor(() => expect(state()).toBe('in:ayse@itu.edu.tr'));
    expect(api.refreshAccess).not.toHaveBeenCalled();
  });

  it('ends unauthenticated when /me fails after a successful refresh', async () => {
    api.refreshAccess.mockResolvedValue({ access: 'fresh' });
    api.getMe.mockRejectedValue(new Error('boom'));

    renderProvider();

    await waitFor(() => expect(state()).toBe('out'));
  });

  it('logs in and loads the user', async () => {
    api.refreshAccess.mockResolvedValue(null);
    api.loginApi.mockResolvedValue({ access: 'a' });
    api.getMe.mockResolvedValue(meResponse);
    renderProvider();
    await waitFor(() => expect(state()).toBe('out'));

    await act(() => latest.auth!.login({ email: user.email, password: 'secret123' }));

    expect(api.loginApi).toHaveBeenCalledWith({ email: user.email, password: 'secret123' });
    // The previous user's cached data is dropped before signing in.
    const lastClear = vi.mocked(clearPersonalCache).mock.invocationCallOrder.at(-1)!;
    expect(lastClear).toBeLessThan(api.loginApi.mock.invocationCallOrder[0]);
    expect(state()).toBe('in:ayse@itu.edu.tr');
  });

  it('clears local state on logout even if the API call fails', async () => {
    setAccessToken('existing');
    api.getMe.mockResolvedValue(meResponse);
    api.logoutApi.mockRejectedValue(new Error('network'));
    renderProvider();
    await waitFor(() => expect(state()).toBe('in:ayse@itu.edu.tr'));

    await act(() => latest.auth!.logout());

    expect(state()).toBe('out');
    expect(clearPersonalCache).toHaveBeenCalledOnce();
  });

  it('remembers the signed-in user for offline use', async () => {
    api.refreshAccess.mockResolvedValue({ access: 'fresh' });
    api.getMe.mockResolvedValue(meResponse);

    renderProvider();

    await waitFor(() => expect(state()).toBe('in:ayse@itu.edu.tr'));
    expect(loadUserSnapshot()).toEqual(user);
  });

  it('opens read-only with the last user when starting offline', async () => {
    saveUserSnapshot(user);
    api.refreshAccess.mockRejectedValue(networkError());

    renderProvider();

    await waitFor(() => expect(state()).toBe('in:ayse@itu.edu.tr:offline'));
    expect(clearPersonalCache).not.toHaveBeenCalled();
  });

  it('signs out when starting offline without a stored user', async () => {
    api.refreshAccess.mockRejectedValue(networkError());

    renderProvider();

    await waitFor(() => expect(state()).toBe('out'));
  });

  it('drops the stored user and cache when the server rejects the session', async () => {
    saveUserSnapshot(user);
    api.refreshAccess.mockResolvedValue(null);

    renderProvider();

    await waitFor(() => expect(state()).toBe('out'));
    expect(loadUserSnapshot()).toBeNull();
    expect(clearPersonalCache).toHaveBeenCalledOnce();
  });

  it('drops the stored user when /me is rejected', async () => {
    saveUserSnapshot(user);
    api.refreshAccess.mockResolvedValue({ access: 'fresh' });
    api.getMe.mockRejectedValue(new ApiException(401, 'UNAUTHORIZED', 'expired'));

    renderProvider();

    await waitFor(() => expect(state()).toBe('out'));
    expect(loadUserSnapshot()).toBeNull();
  });

  it('leaves read-only mode when the connection comes back', async () => {
    saveUserSnapshot(user);
    api.refreshAccess.mockRejectedValueOnce(networkError()).mockResolvedValueOnce({ access: 'fresh' });
    api.getMe.mockResolvedValue(meResponse);
    renderProvider();
    await waitFor(() => expect(state()).toBe('in:ayse@itu.edu.tr:offline'));

    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    await waitFor(() => expect(state()).toBe('in:ayse@itu.edu.tr'));
  });

  it('clears the stored user on logout', async () => {
    setAccessToken('existing');
    api.getMe.mockResolvedValue(meResponse);
    api.logoutApi.mockResolvedValue({ msg: 'ok' });
    renderProvider();
    await waitFor(() => expect(state()).toBe('in:ayse@itu.edu.tr'));

    await act(() => latest.auth!.logout());

    expect(loadUserSnapshot()).toBeNull();
  });

  it('keeps the stored user and cache when the server is temporarily down at start', async () => {
    saveUserSnapshot(user);
    api.refreshAccess.mockRejectedValue(new ApiException(503, 'REFRESH_FAILED', 'down'));

    renderProvider();

    await waitFor(() => expect(state()).toBe('out'));
    expect(loadUserSnapshot()).toEqual(user);
    expect(clearPersonalCache).not.toHaveBeenCalled();
  });

  it('signs out when a request finds the session revoked', async () => {
    setAccessToken('existing');
    api.getMe.mockResolvedValue(meResponse);
    renderProvider();
    await waitFor(() => expect(state()).toBe('in:ayse@itu.edu.tr'));

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 401 })));
    await act(async () => {
      await refreshSession();
    });
    vi.unstubAllGlobals();

    expect(state()).toBe('out');
  });

  it('retries periodically while online if the server was unreachable at start', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    saveUserSnapshot(user);
    api.refreshAccess.mockRejectedValueOnce(networkError()).mockResolvedValueOnce({ access: 'fresh' });
    api.getMe.mockResolvedValue(meResponse);
    renderProvider();
    await waitFor(() => expect(state()).toBe('in:ayse@itu.edu.tr:offline'));

    act(() => {
      vi.advanceTimersByTime(OFFLINE_SESSION_RETRY_MS);
    });

    await waitFor(() => expect(state()).toBe('in:ayse@itu.edu.tr'));
    vi.useRealTimers();
  });

  it('does not retry on the timer while the device is offline', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    saveUserSnapshot(user);
    api.refreshAccess.mockRejectedValue(networkError());
    renderProvider();
    await waitFor(() => expect(state()).toBe('in:ayse@itu.edu.tr:offline'));

    act(() => {
      vi.advanceTimersByTime(OFFLINE_SESSION_RETRY_MS * 3);
    });

    expect(api.refreshAccess).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
});
