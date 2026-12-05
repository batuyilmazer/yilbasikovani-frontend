import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * The `?token=` of an e-mail link (verification, password reset). Once read, the token is moved
 * out of the address bar into the history entry's state: it no longer shows in the URL, in
 * browser history or sync, or in a shared screenshot, but a reload of the same tab still has it.
 */
export function useOneTimeUrlToken(): string | null {
  const location = useLocation();
  const navigate = useNavigate();
  const fromUrl = new URLSearchParams(location.search).get('token');
  const fromState = (location.state as { token?: unknown } | null)?.token;
  const token = fromUrl ?? (typeof fromState === 'string' ? fromState : null);

  useEffect(() => {
    if (!fromUrl) return;
    const params = new URLSearchParams(location.search);
    params.delete('token');
    const search = params.toString();
    void navigate(
      { pathname: location.pathname, search: search ? `?${search}` : '', hash: location.hash },
      { replace: true, state: { token: fromUrl } }
    );
  }, [fromUrl, location.pathname, location.search, location.hash, navigate]);

  return token;
}
