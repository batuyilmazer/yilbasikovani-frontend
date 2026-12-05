/**
 * The in-app page ProtectedRoute sent a signed-out visitor away from (`state.from`, path and
 * query), or `fallback`. Anything that is not an in-app path is ignored.
 */
export function returnPath(state: unknown, fallback = '/home'): string {
  const from = (state as { from?: { pathname?: unknown; search?: unknown } } | null)?.from;
  const pathname = typeof from?.pathname === 'string' ? from.pathname : '';
  if (!pathname.startsWith('/') || pathname.startsWith('//')) return fallback;
  return pathname + (typeof from?.search === 'string' ? from.search : '');
}
