import { describe, expect, it, vi } from 'vitest';
import { onLiveEvent } from '../live/liveEvents';
import { handleServiceWorkerMessage } from './swMessages';

describe('handleServiceWorkerMessage', () => {
  it.each([
    ['matchReady', 'status'],
    ['matchReady', 'match'],
    ['chatOpened', 'status'],
    ['newMessage', 'chat'],
  ] as const)('turns a %s push into a %s live event', (type, liveEvent) => {
    const listener = vi.fn();
    const stop = onLiveEvent(liveEvent, listener);
    handleServiceWorkerMessage({ source: 'yk-sw', kind: 'push', payload: { type } }, vi.fn());
    stop();
    expect(listener).toHaveBeenCalledOnce();
  });

  it.each(['announcements', 'gameInvites'] as const)('refetches nothing for a %s push', (type) => {
    const listeners = (['status', 'chat', 'questions'] as const).map((event) => {
      const listener = vi.fn();
      return { listener, stop: onLiveEvent(event, listener) };
    });
    handleServiceWorkerMessage({ source: 'yk-sw', kind: 'push', payload: { type } }, vi.fn());
    listeners.forEach(({ listener, stop }) => {
      stop();
      expect(listener).not.toHaveBeenCalled();
    });
  });

  it('navigates to in-app paths from a notification click', () => {
    const navigate = vi.fn();
    handleServiceWorkerMessage({ source: 'yk-sw', kind: 'navigate', url: '/chat' }, navigate);
    expect(navigate).toHaveBeenCalledWith('/chat');
  });

  it.each(['https://evil.example/', '//evil.example/x', 'javascript:alert(1)'])(
    'ignores navigation to %s',
    (url) => {
      const navigate = vi.fn();
      handleServiceWorkerMessage({ source: 'yk-sw', kind: 'navigate', url }, navigate);
      expect(navigate).not.toHaveBeenCalled();
    }
  );

  it('ignores messages from other sources', () => {
    const navigate = vi.fn();
    handleServiceWorkerMessage({ type: 'SKIP_WAITING' }, navigate);
    handleServiceWorkerMessage(null, navigate);
    expect(navigate).not.toHaveBeenCalled();
  });
});
