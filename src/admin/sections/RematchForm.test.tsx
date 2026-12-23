import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiException } from '../../api/apiFetch';
import { adminFetch } from '../adminApi';
import { AdminRoleContext } from '../role';
import type { RematchResult } from '../types';
import { RematchForm } from './RematchForm';

vi.mock('../adminApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../adminApi')>()),
  adminFetch: vi.fn(),
}));

const person = (id: string) => ({ userId: id, firstName: id, lastName: 'Kaya', email: `${id}@itu.edu.tr` });
const plan: RematchResult = {
  seenWithinDays: 5,
  evaluatedAt: '2026-12-23T18:00:00.000Z',
  done: false,
  matchingRunId: null,
  mailQueued: 0,
  pushQueued: 0,
  summary: { endedMatchCount: 2, newMatchCount: 2, changedUserCount: 4 },
  inactivePairs: [
    { participantA: person('Ayşe'), participantB: person('Burak'), score: 14.2, lowScore: false },
  ],
  activePairs: [{ participantA: person('Can'), participantB: person('Derya'), score: 3, lowScore: true }],
  kept: {
    pairs: [{ matchId: 'm9', inactive: person('Ece'), active: person('Fatih') }],
    people: [{ ...person('Gül'), matchId: null }],
  },
  untouched: {
    bothInactivePairs: 9,
    notWarned: 3,
    deadlinePending: 0,
    unmatchedNotSeen: 1,
    presetPairs: 3,
  },
};
const done = (mailQueued: number): RematchResult => ({
  ...plan,
  done: true,
  matchingRunId: 'r1',
  mailQueued,
});

const onDone = vi.fn();
const form = (days: number | null) => (
  <AdminRoleContext.Provider value="admin">
    <RematchForm days={days} onDone={onDone} />
  </AdminRoleContext.Provider>
);
const previewButton = () => screen.getByRole('button', { name: 'Yeniden eşleştirmeyi önizle' });
const runButton = () => screen.getByRole('button', { name: 'Yeniden eşleştir' });
const confirm = (text: string) => userEvent.type(screen.getByLabelText(/Onaylamak için/), text);

beforeEach(() => {
  vi.mocked(adminFetch).mockReset().mockResolvedValue({ result: plan });
  onDone.mockReset();
});

describe('RematchForm', () => {
  it('shows the plan first and runs only with the typed confirmation', async () => {
    render(form(5));
    await userEvent.click(previewButton());
    expect(adminFetch).toHaveBeenLastCalledWith('/inactivity/rematch', {
      method: 'POST',
      body: { seenWithinDays: 5, dryRun: true },
    });
    const pairs = await screen.findByRole('table', { name: 'İnaktiflerin yeni çiftleri' });
    expect(within(pairs).getByText('Burak Kaya')).toBeInTheDocument();
    expect(screen.getByText(/Ece Kaya \(inaktif\) ↔ Fatih Kaya/)).toBeInTheDocument();
    expect(screen.getByText(/önce uyarı maili gönder/)).toBeInTheDocument();
    expect(screen.getByText('Bu işlem geri alınamaz.')).toBeInTheDocument();
    expect(runButton()).toBeDisabled();
    await confirm('yeniden');
    expect(runButton()).toBeDisabled();
    await userEvent.clear(screen.getByLabelText(/Onaylamak için/));
    await confirm('Yeniden eşleştir');

    vi.mocked(adminFetch).mockResolvedValue({ result: done(4) });
    await userEvent.click(runButton());
    expect(adminFetch).toHaveBeenLastCalledWith('/inactivity/rematch', {
      method: 'POST',
      body: { seenWithinDays: 5, confirmation: 'Yeniden eşleştir' },
    });
    expect(await screen.findByText(/4 mail gönderim kuyruğuna alındı/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Yeniden eşleştir' })).not.toBeInTheDocument();
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('warns when the mails could not be queued', async () => {
    render(form(5));
    await userEvent.click(previewButton());
    await screen.findByText('Bu işlem geri alınamaz.');
    await confirm('Yeniden eşleştir');
    vi.mocked(adminFetch).mockResolvedValue({ result: done(0) });
    await userEvent.click(runButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('Mailler kuyruğa alınamadı');
  });

  it('drops the plan when the threshold changes', async () => {
    const { rerender } = render(form(5));
    await userEvent.click(previewButton());
    await screen.findByText('Bu işlem geri alınamaz.');
    rerender(form(7));
    expect(screen.queryByText('Bu işlem geri alınamaz.')).not.toBeInTheDocument();
  });

  it('offers no run when there is nobody to match, and explains a refusal', async () => {
    vi.mocked(adminFetch).mockResolvedValueOnce({
      result: { ...plan, summary: { endedMatchCount: 0, newMatchCount: 0, changedUserCount: 0 } },
    });
    render(form(5));
    await userEvent.click(previewButton());
    expect(await screen.findByText('Yeniden eşleştirilecek kimse yok.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Yeniden eşleştir' })).not.toBeInTheDocument();

    vi.mocked(adminFetch).mockRejectedValueOnce(new ApiException(409, 'NO_NEW_PARTNER', 'x'));
    await userEvent.click(previewButton());
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('yalnızca eski eşleri kalıyor'));
  });
});
