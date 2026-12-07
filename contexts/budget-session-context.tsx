import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/auth/AuthContext';
import * as syncApi from '@/sync/api';
import type { BudgetInvite, BudgetSummary } from '@/sync/api';
import { migrateLocalDataToBudget } from '@/storage/migrate-guest-data';

const ACTIVE_BUDGET_KEY_PREFIX = 'budget:active-budget-id:';

// Scoped per signed-in user's email — an unscoped key would restore a budget from whichever
// account was last signed in on this device, including into a different account's session
// (surfacing as "Not a member of this budget" once the mismatch is discovered) and leaving
// signed-out state pointed at a real synced budget instead of properly falling back to local.
function activeBudgetKey(email: string): string {
  return `${ACTIVE_BUDGET_KEY_PREFIX}${email}`;
}

type BudgetSessionContextValue = {
  activeBudgetId: string | null;
  activeBudget: BudgetSummary | null;
  budgets: BudgetSummary[];
  invites: BudgetInvite[];
  loading: boolean;
  setActiveBudgetId: (id: string | null) => void;
  refreshBudgets: () => Promise<void>;
  refreshInvites: () => Promise<void>;
  createBudget: (name: string) => Promise<BudgetSummary>;
  renameBudget: (id: string, name: string) => Promise<void>;
  leaveBudget: (id: string) => Promise<void>;
};

const BudgetSessionContext = createContext<BudgetSessionContextValue | null>(null);

export function BudgetSessionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [activeBudgetId, setActiveBudgetIdState] = useState<string | null>(null);
  const [budgets, setBudgets] = useState<BudgetSummary[]>([]);
  const [invites, setInvites] = useState<BudgetInvite[]>([]);
  const [loading, setLoading] = useState(false);
  const budgetsRef = useRef<BudgetSummary[]>([]);
  const creatingRef = useRef(false);
  budgetsRef.current = budgets;

  // Restore (or clear) the active budget whenever the signed-in identity changes, keyed to
  // that specific user — never falls back to some other account's last-active budget, and
  // signing out (user becomes null) always clears back to no active budget synchronously,
  // rather than leaving the previous account's id in place until some later effect notices.
  useEffect(() => {
    if (!user) {
      setActiveBudgetIdState(null);
      return;
    }
    let cancelled = false;
    AsyncStorage.getItem(activeBudgetKey(user.email)).then((v) => {
      if (!cancelled) setActiveBudgetIdState(v ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const setActiveBudgetId = useCallback(
    (id: string | null) => {
      setActiveBudgetIdState(id);
      if (!user) return;
      if (id) {
        AsyncStorage.setItem(activeBudgetKey(user.email), id).catch(() => {});
        // Fire-and-forget: internally idempotent, safe to re-run on repeated activation.
        migrateLocalDataToBudget(id).catch(() => {});
      } else {
        AsyncStorage.removeItem(activeBudgetKey(user.email)).catch(() => {});
      }
    },
    [user],
  );

  const refreshBudgets = useCallback(async () => {
    if (!user) {
      setBudgets([]);
      return;
    }
    const { budgets: list } = await syncApi.listMyBudgets();
    setBudgets(list);
    if (activeBudgetId && !list.some((b) => b.id === activeBudgetId)) {
      setActiveBudgetId(null);
    }
  }, [user, activeBudgetId, setActiveBudgetId]);

  const refreshInvites = useCallback(async () => {
    if (!user) {
      setInvites([]);
      return;
    }
    const { invites: list } = await syncApi.listMyInvites();
    setInvites(list);
  }, [user]);

  const createBudget = useCallback(
    async (name: string) => {
      const budget = await syncApi.createBudget(name);
      await refreshBudgets();
      return budget;
    },
    [refreshBudgets],
  );

  const renameBudget = useCallback(
    async (id: string, name: string) => {
      await syncApi.renameBudget(id, name);
      await refreshBudgets();
    },
    [refreshBudgets],
  );

  const leaveBudget = useCallback(
    async (id: string) => {
      await syncApi.leaveBudget(id);
      if (activeBudgetId === id) setActiveBudgetId(null);
      await refreshBudgets();
    },
    [activeBudgetId, setActiveBudgetId, refreshBudgets],
  );

  useEffect(() => {
    if (!user) {
      setBudgets([]);
      setInvites([]);
      return;
    }
    setLoading(true);
    Promise.all([refreshBudgets(), refreshInvites()]).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.email]);

  // Self-healing invariant: a signed-in user should never be stuck with zero budgets. Normally
  // sign-up/sign-in assigns one via migrateOrDiscard (see sign-in-form.tsx), but that flow can
  // fail partway (e.g. a network blip right after account creation) and leave the user signed
  // in with nothing — there's no retry affordance for that anywhere else, so recover here.
  //
  // migrateOrDiscard itself is also mid-flight for a few seconds on normal sign-up/sign-in (it
  // awaits its own createBudget call after this provider's mount effect already found zero
  // budgets), so this can't fire immediately or it races that flow into creating a duplicate
  // budget. Debounce it — only self-heal if the zero-budget state is still true after giving
  // the normal flow a real chance to finish, and re-check budgets.length right before creating
  // in case it resolved in the meantime.
  useEffect(() => {
    if (!user || loading || budgets.length > 0) return;
    const timer = setTimeout(() => {
      if (budgetsRef.current.length > 0 || creatingRef.current) return;
      creatingRef.current = true;
      createBudget('My Budget')
        .then((budget) => setActiveBudgetId(budget.id))
        .catch(() => {})
        .finally(() => {
          creatingRef.current = false;
        });
    }, 8000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading, budgets.length]);

  const activeBudget = useMemo(
    () => budgets.find((b) => b.id === activeBudgetId) ?? null,
    [budgets, activeBudgetId],
  );

  const value = useMemo(
    () => ({
      activeBudgetId,
      activeBudget,
      budgets,
      invites,
      loading,
      setActiveBudgetId,
      refreshBudgets,
      refreshInvites,
      createBudget,
      renameBudget,
      leaveBudget,
    }),
    [
      activeBudgetId,
      activeBudget,
      budgets,
      invites,
      loading,
      setActiveBudgetId,
      refreshBudgets,
      refreshInvites,
      createBudget,
      renameBudget,
      leaveBudget,
    ],
  );

  return <BudgetSessionContext.Provider value={value}>{children}</BudgetSessionContext.Provider>;
}

export function useBudgetSession() {
  const ctx = useContext(BudgetSessionContext);
  if (!ctx) throw new Error('useBudgetSession must be used inside BudgetSessionProvider');
  return ctx;
}
