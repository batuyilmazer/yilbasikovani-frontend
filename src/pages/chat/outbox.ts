import type { ChatMessage } from '../../api/types';

/** A message this user sent that is not (known to be) saved on the server yet. */
export interface OutgoingMessage {
  /** Only on this device; the saved message gets the server's own id. */
  localId: string;
  content: string;
  createdAt: string;
  status: 'sending' | 'failed';
  /** Why it failed, in Turkish. */
  error: string;
  /** The server gave no answer, so the message may have been saved after all. */
  uncertain: boolean;
  /**
   * Server time of the newest message shown when it was first sent ('' for none): a saved copy is
   * always newer. Server times only, so a wrong clock on this device does not matter.
   */
  after: string;
}

/**
 * The outgoing messages still to show: without those whose saved copy is already in `messages`.
 * That happens when the copy arrives (`newMessage`, or the history after a reconnect) but the ack
 * does not. Messages the server refused are never matched, and a copy confirmed by its own ack
 * (`confirmedIds`) or already matched to an earlier message does not count for another one with
 * the same text.
 */
export function withoutDelivered(
  outgoing: readonly OutgoingMessage[],
  messages: readonly ChatMessage[],
  isOwn: (message: ChatMessage) => boolean,
  confirmedIds: ReadonlySet<string>
): OutgoingMessage[] {
  const taken = new Set(confirmedIds);
  return outgoing.filter((item) => {
    if (item.status === 'failed' && !item.uncertain) return true;
    const copy = messages.find(
      (message) =>
        isOwn(message) &&
        message.content === item.content &&
        message.createdAt > item.after &&
        !taken.has(message.id)
    );
    if (copy) taken.add(copy.id);
    return !copy;
  });
}

/**
 * The saved messages with the outgoing ones in between, each right after the messages that were
 * there when it was sent. A failed message keeps that place while newer ones arrive below it.
 */
export function withOutgoing(
  messages: ChatMessage[],
  outgoing: readonly OutgoingMessage[],
  senderId: string | null
): ChatMessage[] {
  if (outgoing.length === 0 || senderId === null) return messages;
  const merged = [...messages];
  // From the last one, so an insertion does not move the places still to be filled.
  [...outgoing].reverse().forEach(({ localId, content, createdAt, after }) => {
    const place = messages.filter((message) => message.createdAt <= after).length;
    merged.splice(place, 0, { id: localId, senderId, content, createdAt });
  });
  return merged;
}
