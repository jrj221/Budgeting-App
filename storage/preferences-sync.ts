import { useCallback, useRef } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { useBudgetSession } from '@/contexts/budget-session-context';
import { getBudget, updatePreferences } from '@/sync/api';

/**
 * requireNamedTransactions lives as an attr on the Budgets row server-side rather than as
 * an adapter-managed entity — there's exactly one per budget, so it doesn't fit the
 * per-entity CRUD shape of BudgetDataAdapter. This hook is the seam preferences-context
 * uses to read/write it for the active synced budget, falling back to a no-op when signed
 * out or no budget is active (that context already handles the local-only path itself).
 *
 * The backend's updatePreferences endpoint still takes schemeId alongside
 * requireNamedTransactions (other clients, e.g. web, keep schemeId budget-scoped) — this
 * hook round-trips whatever schemeId the row already has so a requireNamedTransactions-only
 * change here never clobbers it, without this app reading or acting on that value itself.
 */
export function useBudgetPreferencesSync() {
  const { user } = useAuth();
  const { activeBudgetId } = useBudgetSession();
  const active = !!(user && activeBudgetId);
  const activeBudgetIdRef = useRef(activeBudgetId);
  activeBudgetIdRef.current = activeBudgetId;

  const fetchRemote = useCallback(async (): Promise<{ requireNamedTransactions: boolean } | null> => {
    if (!active || !activeBudgetIdRef.current) return null;
    const budget = await getBudget(activeBudgetIdRef.current);
    return { requireNamedTransactions: budget.requireNamedTransactions };
  }, [active]);

  const pushRemote = useCallback(
    async (prefs: { requireNamedTransactions: boolean }) => {
      if (!active || !activeBudgetIdRef.current) return;
      const budgetId = activeBudgetIdRef.current;
      try {
        const current = await getBudget(budgetId);
        await updatePreferences(budgetId, { requireNamedTransactions: prefs.requireNamedTransactions, schemeId: current.schemeId });
      } catch {
        // best-effort — a transient failure here just means the next toggle retries
      }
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
