import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextType } from '../contexts/useAuth';
import { OfflineBanner } from './OfflineBanner';

const auth = (isOfflineSession: boolean): AuthContextType => ({
  user: null,
  isAuthenticated: true,
  isLoading: false,
  isOfflineSession,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  refreshUser: vi.fn(),
  deleteAccount: vi.fn(),
});

const renderBanner = ({ online, offlineSession }: { online: boolean; offlineSession: boolean }) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  return render(
    <AuthContext.Provider value={auth(offlineSession)}>
      <OfflineBanner />
    </AuthContext.Provider>
  );
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('OfflineBanner', () => {
  it('is hidden while online with a live session', () => {
    const { container } = renderBanner({ online: true, offlineSession: false });
    expect(container).toBeEmptyDOMElement();
  });

  it('explains the device is offline', () => {
    renderBanner({ online: false, offlineSession: true });
    expect(screen.getByRole('status')).toHaveTextContent('Çevrimdışısın');
  });

  it('explains the server is unreachable when the device is online', () => {
    renderBanner({ online: true, offlineSession: true });
    expect(screen.getByRole('status')).toHaveTextContent('Sunucuya şu anda ulaşılamıyor');
  });
});
