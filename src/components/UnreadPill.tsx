import { unreadLabel } from '../live/useUnreadChatCount';
import './UnreadPill.css';

/** Small count next to a button label; screen readers hear "3 okunmamış mesaj". */
export function UnreadPill({ count }: { count: number }) {
  return (
    <span className="unread-pill">
      <span aria-hidden="true">{count > 99 ? '99+' : count}</span>
      <span className="sr-only">, {unreadLabel(count)}</span>
    </span>
  );
}
