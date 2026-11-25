import { useEffect } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth';
import { clearPersonalCache } from '../pwa/clearPersonalCache';
import { clearAccessToken, setAccessToken } from '../api/apiFetch';
import type { MeResponse, User } from '../api/types';
import { AuthProvider } from './AuthContext';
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
      {auth.isLoading ? 'loading' : auth.isAuthenticated ? `in:${auth.user?.email}` : 'out'}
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

beforeEach(() => {
  vi.resetAllMocks();
  clearAccessToken();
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
    expect(clearPersonalCache).toHaveBeenCalledOnce();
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
});
