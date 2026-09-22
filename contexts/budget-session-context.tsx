import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@/auth/AuthContext';
import * as syncApi from '@/sync/api';
import type { BudgetInvite, BudgetSummary } from '@/sync/api';
import { migrateLocalDataToBudget } from '@/storage/migrate-guest-data';

const ACTIVE_BUDGET_KEY = 'budget:active-budget-id';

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
};

const BudgetSessionContext = createContext<BudgetSessionContextValue | null>(null);

export function BudgetSessionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [activeBudgetId, setActiveBudgetIdState] = useState<string | null>(null);
  const [budgets, setBudgets] = useState<BudgetSummary[]>([]);
  const [invites, setInvites] = useState<BudgetInvite[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(ACTIVE_BUDGET_KEY).then((v) => {
      if (v) setActiveBudgetIdState(v);
    });
  }, []);

  const setActiveBudgetId = useCallback((id: string | null) => {
    setActiveBudgetIdState(id);
    if (id) {
      AsyncStorage.setItem(ACTIVE_BUDGET_KEY, id).catch(() => {});
      // Fire-and-forget: internally idempotent, safe to re-run on repeated activation.
      migrateLocalDataToBudget(id).catch(() => {});
    } else {
      AsyncStorage.removeItem(ACTIVE_BUDGET_KEY).catch(() => {});
    }
  }, []);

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
    }),
    [activeBudgetId, activeBudget, budgets, invites, loading, setActiveBudgetId, refreshBudgets, refreshInvites, createBudget],
  );

  return <BudgetSessionContext.Provider value={value}>{children}</BudgetSessionContext.Provider>;
}

export function useBudgetSession() {
  const ctx = useContext(BudgetSessionContext);
  if (!ctx) throw new Error('useBudgetSession must be used inside BudgetSessionProvider');
  return ctx;
}
