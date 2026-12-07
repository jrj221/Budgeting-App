import NetInfo from '@react-native-community/netinfo';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { useBudgetSession } from '@/contexts/budget-session-context';
import { BudgetDataAdapter } from './adapter';
import { drainOutbox } from './drain-outbox';
import { LocalAdapter } from './local-adapter';
import { RemoteAdapter } from './remote-adapter';

const localAdapter = new LocalAdapter();

/**
 * Resolves which BudgetDataAdapter is active:
 * - signed out -> LocalAdapter (same AsyncStorage keys/format as always)
 * - signed in + active budget selected -> RemoteAdapter(budgetId)
 * - signed in, no active budget selected yet -> LocalAdapter as a transient fallback only
 *   (sign-in/sign-up always assigns an active budget as part of auth — see sign-in-form.tsx's
 *   migrateOrDiscard — so this case should only be hit briefly while that's in flight).
 */
function useResolvedAdapter(): BudgetDataAdapter {
  const { user } = useAuth();
  const { activeBudgetId } = useBudgetSession();

  return useMemo(() => {
    if (user && activeBudgetId) return new RemoteAdapter(activeBudgetId);
    return localAdapter;
  }, [user, activeBudgetId]);
}

const AdapterContext = createContext<BudgetDataAdapter | null>(null);

export function StorageProvider({ children }: { children: ReactNode }) {
  const adapter = useResolvedAdapter();

  useEffect(() => {
    return NetInfo.addEventListener((state) => {
      if (state.isConnected) drainOutbox();
    });
  }, []);

  return <AdapterContext.Provider value={adapter}>{children}</AdapterContext.Provider>;
}

export function useActiveDataAdapter(): BudgetDataAdapter {
  const ctx = useContext(AdapterContext);
  if (!ctx) throw new Error('useActiveDataAdapter must be used inside StorageProvider');
  return ctx;
}
