import { describe, expect, it } from 'vitest';
import { formatDayLabel, withDaySeparators } from './chatFormat';

const now = new Date(2026, 11, 5, 15, 0);
const at = (month: number, day: number, hour = 12, year = 2026) =>
  new Date(year, month, day, hour).toISOString();

describe('chatFormat', () => {
  it('labels today, yesterday and older days', () => {
    expect(formatDayLabel(at(11, 5), now)).toBe('Bugün');
    expect(formatDayLabel(at(11, 4, 23), now)).toBe('Dün');
    expect(formatDayLabel(at(11, 1), now)).toBe('1 Aralık');
    expect(formatDayLabel(at(11, 24, 12, 2025), now)).toBe('24 Aralık 2025');
  });

  it('puts one separator before the first message of each day', () => {
    const message = (id: string, createdAt: string) => ({ id, content: id, senderId: 'u', createdAt });
    const items = withDaySeparators(
      [message('a', at(11, 4, 10)), message('b', at(11, 4, 11)), message('c', at(11, 5, 9))],
      now
    );
    expect(items.map((item) => (item.kind === 'day' ? item.label : item.message.id))).toEqual([
      'Dün',
      'a',
      'b',
      'Bugün',
      'c',
    ]);
  });
});
