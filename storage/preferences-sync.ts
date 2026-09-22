import { useCallback, useRef } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { useBudgetSession } from '@/contexts/budget-session-context';
import { getBudget, updatePreferences } from '@/sync/api';

/**
 * Preferences (requireNamedTransactions, schemeId) live as attrs on the Budgets row
 * server-side rather than as adapter-managed entities — there's exactly one of them per
 * budget, so they don't fit the per-entity CRUD shape of BudgetDataAdapter. This hook is
 * the seam preferences-context and theme-context both use to read/write them for the
 * active synced budget, falling back to a no-op when signed out or no budget is active
 * (those contexts already handle the local-only path themselves).
 */
export function useBudgetPreferencesSync() {
  const { user } = useAuth();
  const { activeBudgetId } = useBudgetSession();
  const active = !!(user && activeBudgetId);
  const activeBudgetIdRef = useRef(activeBudgetId);
  activeBudgetIdRef.current = activeBudgetId;

  const fetchRemote = useCallback(async (): Promise<{ requireNamedTransactions: boolean; schemeId: string } | null> => {
    if (!active || !activeBudgetIdRef.current) return null;
    const budget = await getBudget(activeBudgetIdRef.current);
    return { requireNamedTransactions: budget.requireNamedTransactions, schemeId: budget.schemeId };
  }, [active]);

  const pushRemote = useCallback(
    (prefs: { requireNamedTransactions: boolean; schemeId: string }) => {
      if (!active || !activeBudgetIdRef.current) return;
      updatePreferences(activeBudgetIdRef.current, prefs).catch(() => {});
    },
    [active],
  );

  return { active, fetchRemote, pushRemote };
}

/** Re-run `effect` whenever the active budget identity changes (sign-in or budget switch). */
export function useActiveBudgetKey(): string {
  const { user } = useAuth();
  const { activeBudgetId } = useBudgetSession();
  return `${user?.email ?? 'anon'}:${activeBudgetId ?? 'local'}`;
}
