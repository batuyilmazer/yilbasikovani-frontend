import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '../../api/types';
import { withOutgoing, withoutDelivered, type OutgoingMessage } from './outbox';

const at = (minute: number) => `2026-12-14T10:${String(minute).padStart(2, '0')}:00.000Z`;
const saved = (id: string, senderId: string, content: string, minute: number): ChatMessage => ({
  id,
  senderId,
  content,
  createdAt: at(minute),
});
const item = (localId: string, content: string, patch: Partial<OutgoingMessage> = {}): OutgoingMessage => ({
  localId,
  content,
  createdAt: at(30),
  status: 'sending',
  error: '',
  uncertain: false,
  after: at(5),
  ...patch,
});
const isOwn = (message: ChatMessage) => message.senderId === 'me';
const left = (
  outgoing: OutgoingMessage[],
  messages: ChatMessage[],
  confirmed: ReadonlySet<string> = new Set()
) => withoutDelivered(outgoing, messages, isOwn, confirmed).map(({ localId }) => localId);

describe('withoutDelivered', () => {
  it('drops a message whose saved copy arrived without an ack', () => {
    const messages = [saved('1', 'me', 'selam', 6)];
    expect(left([item('a', 'selam')], messages)).toEqual([]);
    expect(left([item('a', 'selam', { status: 'failed', uncertain: true })], messages)).toEqual([]);
  });

  it('keeps it when only an older or a partner message has the same text', () => {
    const messages = [saved('1', 'me', 'selam', 5), saved('2', 'partner', 'selam', 6)];
    expect(left([item('a', 'selam')], messages)).toEqual(['a']);
  });

  it('keeps a refused message even if the same text was sent later', () => {
    const refused = item('a', 'selam', { status: 'failed' });
    expect(left([refused], [saved('1', 'me', 'selam', 6)])).toEqual(['a']);
  });

  it('counts each saved copy for one message only', () => {
    const twice = [item('a', 'tamam'), item('b', 'tamam')];
    const copy = saved('1', 'me', 'tamam', 6);
    expect(left(twice, [copy])).toEqual(['b']);
    // The copy was confirmed by the ack of an earlier message, already gone from the list.
    expect(left([twice[1]], [copy], new Set(['1']))).toEqual(['b']);
  });
});

describe('withOutgoing', () => {
  it('puts outgoing messages after the ones that were there when they were sent', () => {
    const messages = [saved('1', 'partner', 'selam', 5), saved('2', 'partner', 'orada mısın', 7)];
    const merged = withOutgoing(
      messages,
      [item('a', 'x'), item('b', 'y'), item('c', 'z', { after: at(7) })],
      'me'
    );
    expect(merged.map(({ id }) => id)).toEqual(['1', 'a', 'b', '2', 'c']);
  });

  it('returns the same list when nothing is on its way', () => {
    const messages = [saved('1', 'partner', 'selam', 5)];
    expect(withOutgoing(messages, [], 'me')).toBe(messages);
  });
});
