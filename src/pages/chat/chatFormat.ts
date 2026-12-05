import type { ChatMessage } from '../../api/types';

/** `HH:MM` in the device's time zone. */
export function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

/** "Bugün", "Dün", or the date ("3 Aralık", with the year when it is not this year). */
export function formatDayLabel(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (dayKey(date) === dayKey(now)) return 'Bugün';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayKey(date) === dayKey(yesterday)) return 'Dün';
  return date.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}

export type ChatListItem =
  { kind: 'day'; key: string; label: string } | { kind: 'message'; key: string; message: ChatMessage };

/** The messages (in send order) with a day separator before the first message of each day. */
export function withDaySeparators(messages: ChatMessage[], now = new Date()): ChatListItem[] {
  const items: ChatListItem[] = [];
  let lastDay = '';
  for (const message of messages) {
    const day = dayKey(new Date(message.createdAt));
    if (day !== lastDay) {
      items.push({ kind: 'day', key: `day-${day}`, label: formatDayLabel(message.createdAt, now) });
      lastDay = day;
    }
    items.push({ kind: 'message', key: message.id, message });
  }
  return items;
}
