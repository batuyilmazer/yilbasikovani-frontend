import { useState } from 'react';
import { MAX_REPORTED_MESSAGES } from '../../reports/matchReports';

/** The partner's messages picked for a report. `ids` is null while not selecting. */
export function useReportSelection() {
  const [ids, setIds] = useState<readonly string[] | null>(null);
  // The last tap was one message too many.
  const [overLimit, setOverLimit] = useState(false);

  const set = (next: readonly string[] | null, tooMany = false) => {
    setIds(next);
    setOverLimit(tooMany);
  };

  return {
    ids,
    overLimit,
    full: (ids?.length ?? 0) >= MAX_REPORTED_MESSAGES,
    /** Starts selecting, with the pressed message already picked when there is one. */
    start: (id?: string) => set(id ? [id] : []),
    toggle: (id: string) => {
      if (!ids) return;
      if (ids.includes(id)) set(ids.filter((other) => other !== id));
      else if (ids.length >= MAX_REPORTED_MESSAGES) set(ids, true);
      else set([...ids, id]);
    },
    stop: () => set(null),
  };
}

export type ReportSelection = ReturnType<typeof useReportSelection>;
