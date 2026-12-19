import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiException } from '../../api/apiFetch';
import { adminFetch } from '../adminApi';
import { AdminRoleContext } from '../role';
import type { Inactivity, InactiveUser } from '../types';
import { InactivitySection } from './InactivitySection';

vi.mock('../adminApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../adminApi')>()),
  adminFetch: vi.fn(),
}));

const person = (userId: string, firstName: string, rest: Partial<InactiveUser>): InactiveUser => ({
  userId,
  email: `${userId}@itu.edu.tr`,
  firstName,
  lastName: 'Kaya',
  matchId: 'm1',
  partnerId: 'x',
  matchCreatedAt: '2026-12-14T18:00:00.000Z',
  lastSeenAt: '2026-12-12T09:30:00.000Z',
  reasons: ['NOT_SEEN'],
  partnerInactive: false,
  warnedAt: null,
  ...rest,
});
const answer = (seenWithinDays: number): Inactivity => ({
  params: { seenWithinDays, evaluatedAt: '2026-12-19T14:00:00.000Z' },
  summary: {
    evaluated: 412,
    inactive: 2,
    notSeenOnly: 1,
    noEngagementOnly: 1,
    both: 0,
    neverSeen: 1,
    pairs: { bothInactive: 0, oneInactive: 2 },
    notSeenByDays: { '1': 120, '2': 88, '3': 61, '5': 42, '7': 30 },
    presetPairsSkipped: 3,
    suspendedSkipped: 1,
    alreadyWarned: 1,
  },
  users: [
    person('u1', 'Ayşe', { lastSeenAt: null }),
    person('u2', 'Burak', { reasons: ['NO_ENGAGEMENT'], warnedAt: '2026-12-18T10:00:00.000Z' }),
  ],
});

interface WarningBody {
  seenWithinDays: number;
  deadline: string;
  dryRun: boolean;
}
/** Answers the list, and each warning call with `recipientCount` (or `reply`). */
const serve = (recipientCount = 1, reply?: () => Promise<unknown>) =>
  vi.mocked(adminFetch).mockImplementation((_path, options) => {
    if (!options?.method) return Promise.resolve(answer(Number(options?.query?.seenWithinDays)));
    const body = options.body as WarningBody;
    return (
      reply?.() ??
      Promise.resolve({
        result: {
          seenWithinDays: body.seenWithinDays,
          deadline: new Date(body.deadline).toISOString(),
          alreadyWarned: 1,
          recipientCount,
          batchId: body.dryRun ? null : 'b1',
          queued: !body.dryRun,
        },
      })
    );
  });
const calls = (method?: string) =>
  vi.mocked(adminFetch).mock.calls.filter(([, options]) => options?.method === method);

const onOpenUser = vi.fn();
const show = () =>
  render(
    <AdminRoleContext.Provider value="admin">
      <InactivitySection onOpenUser={onOpenUser} />
    </AdminRoleContext.Provider>
  );
const daysInput = () => screen.getByLabelText('Kaç gündür girmeyen inaktif sayılsın');
const setDays = (value: string) => fireEvent.change(daysInput(), { target: { value } });
const setDeadline = (value: string) =>
  fireEvent.change(screen.getByLabelText('Son tarih (Türkiye saati)'), { target: { value } });
const countButton = () => screen.getByRole('button', { name: 'Kaç kişiye gideceğini gör' });
const sendButton = () => screen.getByRole('button', { name: 'Gönder' });

async function count() {
  await screen.findByRole('button', { name: 'Ayşe Kaya' });
  setDeadline('2026-12-21T12:00');
  await userEvent.click(countButton());
}

beforeEach(() => {
  vi.mocked(adminFetch).mockReset();
  onOpenUser.mockReset();
});

describe('the inactive list', () => {
  it('shows people with their reasons, filters them and opens their details', async () => {
    serve();
    show();

    const row = (await screen.findByRole('button', { name: 'Ayşe Kaya' })).closest('tr')!;
    expect(within(row).getByText('Hiç')).toBeInTheDocument();
    expect(within(row).getByText('Giriş yapmadı')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Uyarı maili'), 'Gönderildi');
    expect(screen.queryByRole('button', { name: 'Ayşe Kaya' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Burak Kaya' }));
    expect(onOpenUser).toHaveBeenCalledWith('u2');

    await userEvent.selectOptions(screen.getByLabelText('Sebep'), 'Giriş yapmadı');
    expect(screen.getByText('Kayıt yok.')).toBeInTheDocument();
  });

  it('loads again for another threshold, but not for one the backend refuses', async () => {
    serve();
    show();
    await screen.findByRole('button', { name: 'Ayşe Kaya' });

    setDays('31');
    expect(screen.getByRole('alert')).toHaveTextContent('1 ile 30 arasında');
    setDays('');
    expect(calls()).toHaveLength(1);

    setDays('7');
    await screen.findByRole('button', { name: 'Ayşe Kaya' });
    expect(calls().map(([, options]) => options?.query)).toEqual([
      { seenWithinDays: 5 },
      { seenWithinDays: 7 },
    ]);
  });
});

describe('the warning mail', () => {
  it('counts first, sends exactly what was counted, then reloads the list', async () => {
    serve();
    show();
    await screen.findByRole('button', { name: 'Ayşe Kaya' });
    expect(sendButton()).toBeDisabled();
    await count();

    // Turkey time, whatever the time zone of the machine is.
    expect(calls('POST')[0][1]?.body).toEqual({
      seenWithinDays: 5,
      deadline: '2026-12-21T12:00:00+03:00',
      dryRun: true,
    });
    expect(await screen.findByText(/21 Aralık 2026 Pazartesi.*12:00/)).toBeInTheDocument();

    await userEvent.click(sendButton());
    expect(await screen.findByText('1 mail gönderim kuyruğuna alındı.')).toBeInTheDocument();
    expect(calls('POST')[1][1]?.body).toEqual({
      seenWithinDays: 5,
      deadline: '2026-12-21T09:00:00.000Z',
      dryRun: false,
    });
    await waitFor(() => expect(calls()).toHaveLength(2));
    expect(sendButton()).toBeDisabled();
  });

  it('wants a new count when the deadline or the threshold changes', async () => {
    serve();
    show();
    await count();
    await waitFor(() => expect(sendButton()).toBeEnabled());

    setDeadline('2026-12-22T12:00');
    expect(sendButton()).toBeDisabled();

    await userEvent.click(countButton());
    await waitFor(() => expect(sendButton()).toBeEnabled());
    setDays('7');
    expect(sendButton()).toBeDisabled();
    await screen.findByRole('button', { name: 'Ayşe Kaya' });
    expect(sendButton()).toBeDisabled();
  });

  it('cannot be sent to no one', async () => {
    serve(0);
    show();
    await count();

    expect(await screen.findByText(/Uyarılacak yeni kimse yok\./)).toBeInTheDocument();
    expect(sendButton()).toBeDisabled();
  });

  it('says when the phase does not allow it', async () => {
    serve(1, () => Promise.reject(new ApiException(400, 'PHASE_NOT_OPEN', 'closed')));
    show();
    await count();

    expect(await screen.findByRole('alert')).toHaveTextContent('yalnızca eşleşmeler açıklandıktan sonra');
    expect(sendButton()).toBeDisabled();
  });
});
