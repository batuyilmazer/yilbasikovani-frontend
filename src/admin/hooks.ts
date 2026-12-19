import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { describeAdminError } from './errors';
import type { Paged } from './types';

export const formatDateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

export const PAGE_SIZE = 25;

interface Loaded<T> {
  /** The request this answer belongs to; while it differs from the current one, a load is running. */
  for: string;
  data: T | null;
  error: string;
}

/**
 * Loads `load()` whenever `requestKey` changes (or on `reload`). Answers of outdated
 * requests are dropped; `loading` is true until the current request has answered.
 */
function useKeyedLoad<T>(load: () => Promise<T>, requestKey: string) {
  const [version, setVersion] = useState(0);
  const current = `${requestKey}#${version}`;
  const [state, setState] = useState<Loaded<T>>({ for: '', data: null, error: '' });
  const fetchIt = useEffectEvent(load);

  useEffect(() => {
    let cancelled = false;
    fetchIt()
      .then((data) => {
        if (!cancelled) setState({ for: current, data, error: '' });
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setState((previous) => ({ for: current, data: previous.data, error: describeAdminError(err) }));
      });
    return () => {
      cancelled = true;
    };
  }, [current]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback((data: T) => setState((previous) => ({ ...previous, data })), []);
  return { data: state.data, error: state.error, loading: state.for !== current, reload, setData };
}

/** A paged admin list. Changing `key` (e.g. the filters) goes back to page 1. */
export function usePaged<T>(load: (page: number) => Promise<Paged<T>>, key: string) {
  const [page, setPage] = useState(1);
  const [lastKey, setLastKey] = useState(key);
  if (key !== lastKey) {
    setLastKey(key);
    setPage(1);
  }
  const { data, error, loading, reload } = useKeyedLoad(() => load(page), `${key}|${page}`);
  return { items: data?.items ?? [], pagination: data?.pagination, page, setPage, loading, error, reload };
}

/** One record (`{ overview }`, `{ settings }`, ...), reloaded when `key` changes. */
export function useLoad<T>(load: () => Promise<T>, key = '') {
  return useKeyedLoad(load, key);
}

/**
 * Runs an admin action with a busy flag, the error text and a success notice.
 * `run` resolves with the action's result, or `undefined` when it failed (the error is in
 * `error`). adminFetch resolves `{}` for empty bodies, never `undefined`, so the two cannot mix.
 * `messages` words error codes for this action (see describeAdminError); keep it stable.
 */
export function useAction(messages?: Record<string, string>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const run = useCallback(
    async <T>(action: () => Promise<T>, success?: string | ((result: T) => string)) => {
      setBusy(true);
      setError('');
      setNotice('');
      try {
        const result = await action();
        if (success) setNotice(typeof success === 'function' ? success(result) : success);
        return result;
      } catch (err) {
        setError(describeAdminError(err, messages));
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [messages]
  );

  const clear = useCallback(() => {
    setError('');
    setNotice('');
  }, []);

  return { run, busy, error, notice, clear };
}

/** ISO string for a `datetime-local` value, with the browser's offset (the backend wants one). */
export function localInputToIso(value: string): string {
  const date = new Date(value);
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  return `${value.length === 16 ? `${value}:00` : value}${sign}${pad(offset / 60)}:${pad(offset % 60)}`;
}

/**
 * ISO string for a `datetime-local` value meant as Turkey time, whatever the browser's time zone
 * is. Turkey has been on UTC+3 all year since 2016.
 */
export const istanbulInputToIso = (value: string): string =>
  `${value.length === 16 ? `${value}:00` : value}+03:00`;

/** "21 Aralık 2026 Pazartesi 12:00" in Turkey time. */
export const formatIstanbul = (iso: string): string =>
  new Date(iso).toLocaleString('tr-TR', {
    timeZone: 'Europe/Istanbul',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

/** `datetime-local` value (local time) for an ISO string. */
export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
