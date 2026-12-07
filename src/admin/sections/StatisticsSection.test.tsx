import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminFetch } from '../adminApi';
import type { Statistics } from '../types';
import { StatisticsSection } from './StatisticsSection';

vi.mock('../adminApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../adminApi')>()),
  adminFetch: vi.fn(),
}));

const share = (count: number) => ({ count, percentage: count * 10 });
const base: Statistics = {
  totalParticipants: 10,
  male: share(4),
  female: share(5),
  other: share(1),
  interestAreas: [],
  testAnswerStatistics: [],
};

describe('StatisticsSection', () => {
  beforeEach(() => vi.mocked(adminFetch).mockReset());

  it('shows entry years newest first, then the addresses without a year', async () => {
    vi.mocked(adminFetch).mockResolvedValue({
      statistics: {
        ...base,
        entryYears: [
          { year: 2026, ...share(6) },
          { year: 2023, ...share(3) },
        ],
        nonStudent: share(1),
      },
    });
    render(<StatisticsSection />);

    expect(await screen.findByRole('heading', { name: 'Giriş yılı' })).toBeInTheDocument();
    const labels = screen.getAllByText(/^(2026|2023|Veri yok)$/).map((el) => el.textContent);
    expect(labels).toEqual(['2026', '2023', 'Veri yok']);
    expect(screen.getByText('6 · 60.0%')).toBeInTheDocument();
  });

  it('still shows "Veri yok" when no one in the filter has a readable entry year', async () => {
    vi.mocked(adminFetch).mockResolvedValue({
      statistics: { ...base, entryYears: [], nonStudent: share(10) },
    });
    render(<StatisticsSection />);

    expect(await screen.findByRole('heading', { name: 'Giriş yılı' })).toBeInTheDocument();
    expect(screen.getByText('Veri yok')).toBeInTheDocument();
  });

  it('hides the section when an older backend sends no entry years', async () => {
    vi.mocked(adminFetch).mockResolvedValue({ statistics: base });
    render(<StatisticsSection />);

    expect(await screen.findByRole('heading', { name: 'Cinsiyet' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Giriş yılı' })).not.toBeInTheDocument();
  });
});
