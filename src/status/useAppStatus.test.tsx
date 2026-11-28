import { act, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { AppState, AppStatus } from '../api/types';
import { StatusProvider } from './StatusProvider';
import { createStatusStore } from './statusStore';
import { useAppStatus, useFeatureOpen, usePhaseChange } from './useAppStatus';

const statusFor = (currentState: AppState): AppStatus => ({
  currentState,
  registrationDeadline: '2026-12-10T21:00:00.000Z',
  matchingDate: '2026-12-15T21:00:00.000Z',
  revealDate: '2099-12-20T21:00:00.000Z',
});

function setup(initial: AppState) {
  const fetchStatus = vi.fn<() => Promise<AppStatus>>().mockResolvedValue(statusFor(initial));
  const store = createStatusStore({ fetchStatus });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <StatusProvider store={store}>{children}</StatusProvider>
  );
  return { fetchStatus, store, wrapper };
}

describe('useAppStatus', () => {
  it('starts loading, then exposes the phase', async () => {
    const { wrapper } = setup('MATCHED_PHASE');
    const { result } = renderHook(() => useAppStatus(), { wrapper });
    expect(result.current).toMatchObject({ loading: true, phase: null });

    await act(async () => {});

    expect(result.current).toMatchObject({ loading: false, phase: 'MATCHED_PHASE' });
  });

  it('re-renders feature gates and fires phase-change callbacks', async () => {
    const { fetchStatus, store, wrapper } = setup('MATCHED_PHASE');
    const onChange = vi.fn();
    function Probe() {
      usePhaseChange(onChange);
      return <p>{useFeatureOpen('chat') ? 'chat açık' : 'chat kapalı'}</p>;
    }
    render(<Probe />, { wrapper });
    expect(await screen.findByText('chat kapalı')).toBeInTheDocument();

    fetchStatus.mockResolvedValue(statusFor('DELIVERY_AND_CHAT_PHASE'));
    await act(() => store.refresh({ force: true }));

    expect(screen.getByText('chat açık')).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledWith('DELIVERY_AND_CHAT_PHASE', 'MATCHED_PHASE');
  });

  it('throws outside a StatusProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useAppStatus())).toThrow(/StatusProvider/);
  });
});
