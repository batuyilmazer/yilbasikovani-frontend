import { useEffect, useState, type ReactNode } from 'react';
import { createStatusStore, type StatusStore } from './statusStore';
import { StatusContext } from './useAppStatus';

interface StatusProviderProps {
  children: ReactNode;
  /** Tests pass their own store; the app creates one. */
  store?: StatusStore;
}

/** Owns the app-wide status store and keeps it refreshing while mounted. */
export function StatusProvider({ children, store: givenStore }: StatusProviderProps) {
  const [store] = useState(() => givenStore ?? createStatusStore());
  useEffect(() => store.start(), [store]);
  return <StatusContext.Provider value={store}>{children}</StatusContext.Provider>;
}
