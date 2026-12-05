import { describe, expect, it } from 'vitest';
import { returnPath } from './returnPath';

describe('returnPath', () => {
  it('returns the path and query the visitor came from', () => {
    expect(returnPath({ from: { pathname: '/chat', search: '?a=1' } })).toBe('/chat?a=1');
  });

  it('falls back without a usable path', () => {
    expect(returnPath(null)).toBe('/home');
    expect(returnPath({ from: { pathname: '//evil.example' } }, '/verify-pending')).toBe('/verify-pending');
    expect(returnPath({ from: { pathname: 'https://evil.example' } })).toBe('/home');
  });
});
