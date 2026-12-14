import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiException } from '../../api/apiFetch';
import { adminFetch } from '../adminApi';
import { AdminRoleContext } from '../role';
import type { ContentReport, MatchReport } from '../types';
import { ContentReportsSection } from './ContentReportsSection';
import { MatchReportsSection } from './MatchReportsSection';

vi.mock('../adminApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../adminApi')>()),
  adminFetch: vi.fn(),
}));

const contentReport: ContentReport = {
  id: 'c1',
  reporterUserId: 'u1',
  targetType: 'WORD_RACE_NICKNAME',
  targetId: 'g1',
  targetUserId: 'u2',
  reason: 'OFFENSIVE',
  description: null,
  context: { nickname: 'kotu_ad' },
  status: 'OPEN',
  adminNote: null,
  createdAt: '2026-12-14T10:00:00.000Z',
};
const side = (userId: string, firstName: string) => ({ userId, firstName, lastName: 'Kaya' });
const matchReport: MatchReport = {
  id: 'm1',
  matchId: 'match-1',
  reporterId: 'a',
  scope: 'CHAT',
  description: null,
  reportedMessages: [
    { id: 'msg', senderId: 'b', content: 'kaba bir mesaj', createdAt: '2026-12-14T09:00:00.000Z' },
  ],
  status: 'OPEN',
  adminNote: null,
  resolvedAt: null,
  createdAt: '2026-12-14T10:00:00.000Z',
  reporter: side('a', 'Ayşe'),
  match: { id: 'match-1', participantA: side('a', 'Ayşe'), participantB: side('b', 'Burak') },
};

const pageOf = (item: unknown) => ({ items: [item], pagination: { page: 1, pageSize: 25, total: 1 } });
/** Answers the list with `item`, then one action or save with `reply`. */
const serve = (item: unknown, reply?: () => Promise<unknown>) =>
  vi
    .mocked(adminFetch)
    .mockImplementation((_path, options) =>
      options?.method ? (reply?.() ?? Promise.resolve({})) : Promise.resolve(pageOf(item))
    );
const asObserver = (section: React.ReactNode) =>
  render(<AdminRoleContext.Provider value="observer">{section}</AdminRoleContext.Provider>);

async function suspend(reason: string) {
  await userEvent.click(await screen.findByRole('button', { name: 'Askıya al' }));
  await userEvent.type(screen.getByRole('textbox', { name: 'Askıya al: sebep' }), reason);
  await userEvent.click(screen.getByRole('button', { name: 'Askıya al' }));
}

beforeEach(() => vi.mocked(adminFetch).mockReset());

describe('ContentReportsSection for an observer', () => {
  it('resets a reported nickname through the report, which resolves it', async () => {
    serve(contentReport, () =>
      Promise.resolve({
        report: { ...contentReport, status: 'RESOLVED' },
        user: { id: 'u2', isSuspended: false, nickname: null },
      })
    );
    asObserver(<ContentReportsSection onOpenUser={vi.fn()} />);
    expect(await screen.findByText('kotu_ad')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Takma adı sıfırla' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Takma adı sıfırla: sebep' }), ' küfür ');
    await userEvent.click(screen.getByRole('button', { name: 'Takma adı sıfırla' }));

    expect(adminFetch).toHaveBeenCalledWith('/content-reports/c1/actions', {
      method: 'POST',
      body: { action: 'RESET_NICKNAME', reason: 'küfür' },
    });
    expect(await screen.findByText(/Takma ad sıfırlandı. Rapor durumu: çözüldü/)).toBeInTheDocument();
    // The form follows the new status, and the action is not offered twice.
    expect(screen.getAllByLabelText('Durum')[1]).toHaveValue('RESOLVED');
    expect(screen.getByRole('button', { name: 'Kaydet' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Takma adı sıfırla' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Askıya al' })).toBeInTheDocument();
  });

  it('saves the status and the note', async () => {
    serve(contentReport, () => Promise.resolve({ report: { ...contentReport, adminNote: 'bakıldı' } }));
    asObserver(<ContentReportsSection onOpenUser={vi.fn()} />);
    await userEvent.type(await screen.findByLabelText('Admin notu'), 'bakıldı');
    await userEvent.click(screen.getByRole('button', { name: 'Kaydet' }));
    expect(adminFetch).toHaveBeenCalledWith('/content-reports/c1', {
      method: 'PATCH',
      body: { adminNote: 'bakıldı' },
    });
  });

  it('offers only what the report allows', async () => {
    serve({ ...contentReport, targetType: 'WORD_RACE_GAME' });
    const { unmount } = asObserver(<ContentReportsSection onOpenUser={vi.fn()} />);
    expect(await screen.findByRole('button', { name: 'Askıya al' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Takma adı sıfırla' })).not.toBeInTheDocument();
    unmount();

    serve({ ...contentReport, targetUserId: null });
    asObserver(<ContentReportsSection onOpenUser={vi.fn()} />);
    expect(await screen.findByText('kotu_ad')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Askıya al' })).not.toBeInTheDocument();
  });
});

describe('MatchReportsSection for an observer', () => {
  it('shows the reported messages and who is reported, and suspends them', async () => {
    serve(matchReport, () =>
      Promise.resolve({
        report: { ...matchReport, reporter: undefined, match: undefined, status: 'RESOLVED' },
        user: { id: 'b', isSuspended: true, nickname: null },
      })
    );
    asObserver(<MatchReportsSection />);
    expect(await screen.findByText('kaba bir mesaj')).toBeInTheDocument();
    expect(screen.getByText('Bildirilen:').closest('p')).toHaveTextContent('Bildirilen: Burak Kaya');
    await suspend('hakaret');
    expect(adminFetch).toHaveBeenCalledWith('/reports/m1/actions', {
      method: 'POST',
      body: { action: 'SUSPEND', reason: 'hakaret' },
    });
    expect(await screen.findByText(/askıya alındı. Rapor durumu: çözüldü/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Askıya al' })).not.toBeInTheDocument();
  });

  it('words a refused action in Turkish and keeps offering it', async () => {
    serve(matchReport, () => Promise.reject(new ApiException(409, 'ALREADY_SUSPENDED', 'already')));
    asObserver(<MatchReportsSection />);
    await suspend('hakaret');
    expect(await screen.findByRole('alert')).toHaveTextContent('Kullanıcı zaten askıya alınmış.');
    expect(screen.getByRole('button', { name: 'Askıya al' })).toBeInTheDocument();
  });

  it('says when a chat report has no messages, but not for question reports', async () => {
    const note = 'Bu rapor bildirilen mesajlar olmadan açılmış.';
    serve({ ...matchReport, reportedMessages: [] });
    const { unmount } = asObserver(<MatchReportsSection />);
    expect(await screen.findByText(note)).toBeInTheDocument();
    unmount();
    serve({ ...matchReport, scope: 'QUESTIONS', reportedMessages: [] });
    asObserver(<MatchReportsSection />);
    expect(await screen.findByText('(açıklama yok)')).toBeInTheDocument();
    expect(screen.queryByText(note)).not.toBeInTheDocument();
  });
});
