import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminFetch } from '../adminApi';
import { AdminRoleContext, type AdminRole } from '../role';
import type { StoredPreview } from '../types';
import { MatchingSection } from './MatchingSection';

vi.mock('../adminApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../adminApi')>()),
  adminFetch: vi.fn(),
}));
vi.mock('../../status/useAppStatus', () => ({ useAppStatus: () => ({ phase: 'REGISTRATION_OPEN' }) }));
vi.mock('./MatchingPresets', () => ({ MatchingPresets: () => null }));

const preview: StoredPreview = {
  previewId: 'p1',
  createdAt: '2026-12-13T10:00:00.000Z',
  createdBy: 'admin@itu.edu.tr',
  eligibleCount: 2,
  pairCount: 1,
  solo: null,
  suggestedPair: null,
  score: { average: 12, min: 12, max: 12 },
  zeroCommonHobbyPairs: 0,
  lowScorePairs: 0,
  pairs: [
    {
      participantA: { userId: 'a', firstName: 'Ayşe', lastName: 'Kaya' },
      participantB: { userId: 'b', firstName: 'Burak', lastName: 'Demir' },
      score: 12,
      commonHobbies: [],
      lowScore: false,
    },
  ],
};

const renderAs = (role: AdminRole) =>
  render(
    <AdminRoleContext.Provider value={role}>
      <MatchingSection />
    </AdminRoleContext.Provider>
  );

describe('MatchingSection preview', () => {
  beforeEach(() => {
    vi.mocked(adminFetch).mockReset();
    vi.mocked(adminFetch).mockImplementation((path: string) => {
      if (path === '/matching/preview/latest') return Promise.resolve({ preview });
      if (path === '/observer/matching-opt-out') return Promise.resolve({ matchingOptOut: false });
      return Promise.resolve({ items: [], pagination: { page: 1, pageSize: 20, total: 0 } });
    });
  });

  it('shows the main admin who would be paired with whom', async () => {
    renderAs('admin');
    expect(await screen.findByText('Ayşe Kaya')).toBeInTheDocument();
    expect(screen.getByText('Burak Demir')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Önizleme çalıştır' })).toBeInTheDocument();
  });

  it('neither shows nor requests the preview for observers', async () => {
    renderAs('observer');
    expect(await screen.findByRole('checkbox', { name: 'Eşleştirmeye katılma' })).toBeInTheDocument();
    expect(screen.queryByText('Eşleştirme önizlemesi')).not.toBeInTheDocument();
    expect(vi.mocked(adminFetch).mock.calls.map(([path]) => path)).not.toContain('/matching/preview/latest');
  });
});
