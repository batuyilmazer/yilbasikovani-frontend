import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMatchInfo } from '../api/match';
import type { AppState, AppStatus } from '../api/types';
import { signalMatchChanged } from '../live/matchChanged';
import { StatusProvider } from '../status/StatusProvider';
import { createStatusStore, type StatusStore } from '../status/statusStore';
import MatchProfile from './MatchProfile';

vi.mock('../api/match', () => ({ getMatchInfo: vi.fn() }));
vi.mock('../contexts/useAuth', () => ({ useAuth: () => ({ isOfflineSession: false }) }));
vi.mock('../api/chat', () => ({ getUnreadChatCount: vi.fn().mockResolvedValue(3) }));

const statusFor = (currentState: AppState): AppStatus => ({
  currentState,
  registrationDeadline: '2026-12-10T21:00:00.000Z',
  matchingDate: '2026-12-15T21:00:00.000Z',
  revealDate: '2099-12-20T21:00:00.000Z',
});

const matchInfo = {
  matchedParticipant: {
    firstName: 'A***',
    lastName: 'B***',
    giftAvoidance: 'Fıstık alerjim var.',
    campus: 'AYAZAGA' as const,
  },
  blend: 0.82,
};

let fetchStatus: ReturnType<typeof vi.fn<() => Promise<AppStatus>>>;
let store: StatusStore;

function renderPage() {
  return render(
    <MemoryRouter>
      <StatusProvider store={store}>
        <MatchProfile />
      </StatusProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.mocked(getMatchInfo).mockReset().mockResolvedValue(matchInfo);
  fetchStatus = vi.fn<() => Promise<AppStatus>>().mockResolvedValue(statusFor('MATCHED_PHASE'));
  store = createStatusStore({ fetchStatus });
});

describe('MatchProfile with live status', () => {
  it('shows "Mesajlaş" as soon as the chat phase starts, without a reload', async () => {
    renderPage();
    expect(await screen.findByText('A*** B***')).toBeInTheDocument();
    expect(screen.queryByText('Mesajlaş')).not.toBeInTheDocument();
    expect(getMatchInfo).toHaveBeenCalledTimes(1);

    fetchStatus.mockResolvedValue(statusFor('DELIVERY_AND_CHAT_PHASE'));
    await act(() => store.refresh({ force: true }));

    expect(await screen.findByText('Mesajlaş')).toBeInTheDocument();
    // Unread messages from the partner are counted on the button.
    expect(await screen.findByText('3 okunmamış mesaj', { exact: false })).toBeInTheDocument();
    // The match is refetched for the new phase.
    expect(getMatchInfo).toHaveBeenCalledTimes(2);
  });

  it("shows the partner's gift note", async () => {
    renderPage();
    expect(await screen.findByText('Fıstık alerjim var.')).toBeInTheDocument();
    expect(screen.getByText('Hediyesinde kaçınman gerekenler')).toBeInTheDocument();
  });

  it('keeps the loaded match when a refetch after a phase change fails', async () => {
    renderPage();
    expect(await screen.findByText('A*** B***')).toBeInTheDocument();

    vi.mocked(getMatchInfo).mockRejectedValue(new TypeError('offline'));
    fetchStatus.mockResolvedValue(statusFor('DELIVERY_AND_CHAT_PHASE'));
    await act(() => store.refresh({ force: true }));

    expect(await screen.findByText('Mesajlaş')).toBeInTheDocument();
    expect(screen.getByText('A*** B***')).toBeInTheDocument();
    expect(screen.queryByText(/alınamadı/)).not.toBeInTheDocument();
  });

  it('shows the new partner after a match change', async () => {
    renderPage();
    expect(await screen.findByText('A*** B***')).toBeInTheDocument();
    vi.mocked(getMatchInfo).mockResolvedValue({
      ...matchInfo,
      matchedParticipant: { ...matchInfo.matchedParticipant, firstName: 'C***' },
    });
    act(() => signalMatchChanged());
    expect(await screen.findByText('C*** B***')).toBeInTheDocument();
  });

  it('hides the blend score when the backend does not send one', async () => {
    vi.mocked(getMatchInfo).mockResolvedValue({ ...matchInfo, blend: undefined });
    renderPage();
    expect(await screen.findByText('A*** B***')).toBeInTheDocument();
    expect(screen.queryByAltText('Blend Skorunuz')).not.toBeInTheDocument();
    expect(screen.queryByText('NaN')).not.toBeInTheDocument();
  });
});
