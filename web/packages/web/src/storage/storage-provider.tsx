import type { BudgetDataAdapter } from '@budget/shared';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { isSyncConfigured } from '../lib/supabase';
import { LocalAdapter } from './local-adapter';
import { SyncAdapter } from './sync-adapter';

const AdapterContext = createContext<BudgetDataAdapter | null>(null);

/**
 * Offline-first storage: SyncAdapter (in-browser store + outbox synced to Supabase) when a
 * Supabase project is configured, otherwise a plain LocalAdapter. Mount this only after the
 * passcode gate has passed, so syncing never starts without credentials.
 */
export function StorageProvider({ children }: { children: ReactNode }) {
  const adapter = useMemo<BudgetDataAdapter>(() => (isSyncConfigured ? new SyncAdapter() : new LocalAdapter()), []);
  return <AdapterContext.Provider value={adapter}>{children}</AdapterContext.Provider>;
}

export function useActiveDataAdapter(): BudgetDataAdapter {
  const ctx = useContext(AdapterContext);
  if (!ctx) throw new Error('useActiveDataAdapter must be used inside StorageProvider');
  return ctx;
}
