import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { Transaction } from '@/components/add-transaction-card.presenter';
import { useCategories } from '@/contexts/categories-context';
import { useTransactions } from '@/contexts/transactions-context';
import { useActiveDataAdapter } from '@/storage/storage-provider';
import { STORAGE_KEYS } from '@/storage/keys';
import { computeGoalDerived, Goal, GoalDraft } from '@/utils/goal-calc';
import { sameEntities } from '@/utils/same-entities';

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

type GoalsContextValue = {
  goals: Goal[];
  hydrated: boolean;
  addGoal: (draft: GoalDraft) => Goal | null;
  updateGoal: (id: string, draft: GoalDraft) => Goal | null;
  updateGoalCreatedAt: (id: string, createdAt: string) => void;
  deleteGoal: (id: string) => void;
  completeGoal: (id: string) => void;
  contributeToGoal: (id: string, cents: number) => void;
  contributeSeriestoGoal: (id: string, txs: Transaction[]) => void;
  withdrawFromGoal: (id: string, cents: number) => void;
  replaceAll: (gs: Goal[]) => void;
  clearAll: () => void;
  getGoalByCategory: (categoryId: string | null) => Goal | null;
  isRetiredGoalCategory: (categoryId: string | null | undefined) => boolean;
  getRetiredGoalCategoryMeta: (categoryId: string | null | undefined) => { name: string; color: string } | null;
};

const GoalsContext = createContext<GoalsContextValue | null>(null);

export function GoalsProvider({ children }: { children: ReactNode }) {
  const adapter = useActiveDataAdapter();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [retiredGoalCategories, setRetiredGoalCategories] = useState<Map<string, { name: string; color: string }>>(new Map());
  const { addCategory, deleteCategory, renameCategory, setCategoryColor, setCategoryIcon, getCategory } = useCategories();
  const { addTransactions, transactions } = useTransactions();
  const goalsRef = useRef(goals);
  goalsRef.current = goals;

  useEffect(() => {
    let cancelled = false;
    setHydrated(false);
    adapter
      .hydrate()
      .then(({ goals: gs }) => {
        if (cancelled) return;
        setGoals(gs);
        setHydrated(true);
      })
      .catch(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => { cancelled = true; };
  }, [adapter]);

  useEffect(() => {
    if (!adapter.onRemoteChange) return;
    return adapter.onRemoteChange((snapshot) => {
      setGoals((prev) => (sameEntities(prev, snapshot.goals) ? prev : snapshot.goals));
    });
  }, [adapter]);

  // Retired-goal metadata is client-side derived UX state (so a deleted goal's transactions
  // can still show a name/color), not a synced entity type — it stays in AsyncStorage
  // regardless of which data adapter is active.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEYS.RETIRED_GOAL_CATEGORY_IDS).then((raw) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as Record<string, { name: string; color: string }>;
        setRetiredGoalCategories(new Map(Object.entries(parsed)));
      } catch {
        // corrupt — start fresh
      }
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(
      STORAGE_KEYS.RETIRED_GOAL_CATEGORY_IDS,
      JSON.stringify(Object.fromEntries(retiredGoalCategories)),
    ).catch(() => {});
  }, [retiredGoalCategories]);

  const retireGoalCategory = useCallback((categoryId: string, name: string, color: string) => {
    setRetiredGoalCategories((prev) => new Map([...prev, [categoryId, { name, color }]]));
  }, []);

  const addGoal = useCallback(
    (draft: GoalDraft): Goal | null => {
      const cat = addCategory(draft.name, draft.color, true, draft.icon ?? 'flag');
      if (!cat) return null;
      const derived = computeGoalDerived(draft);
      const goal: Goal = {
        id: generateId('goal'),
        name: draft.name.trim(),
        targetCents: Math.max(0, Math.round(draft.targetCents)),
        weeklyContributionCents: derived.weeklyCents,
        weeksTarget: derived.weeks,
        categoryId: cat.id,
        createdAt: new Date().toISOString(),
        creationMode: draft.mode,
      };
      setGoals((g) => [...g, goal]);
      adapter.addGoal(goal).catch(() => {});
      return goal;
    },
    [addCategory, adapter],
  );

  const updateGoal = useCallback(
    (id: string, draft: GoalDraft): Goal | null => {
      const existing = goalsRef.current.find((g) => g.id === id);
      if (!existing) return null;
      const derived = computeGoalDerived(draft);
      const updated: Goal = {
        ...existing,
        name: draft.name.trim(),
        targetCents: Math.max(0, Math.round(draft.targetCents)),
        weeklyContributionCents: derived.weeklyCents,
        weeksTarget: derived.weeks,
        creationMode: draft.mode,
      };
      setGoals((g) => g.map((x) => (x.id === id ? updated : x)));
      adapter.updateGoal(id, updated).catch(() => {});
      renameCategory(existing.categoryId, draft.name);
      setCategoryColor(existing.categoryId, draft.color);
      if (draft.icon) setCategoryIcon(existing.categoryId, draft.icon);
      return updated;
    },
    [adapter, renameCategory, setCategoryColor, setCategoryIcon],
  );

  const updateGoalCreatedAt = useCallback(
    (id: string, createdAt: string) => {
      setGoals((g) => g.map((x) => (x.id === id ? { ...x, createdAt } : x)));
      adapter.updateGoal(id, { createdAt }).catch(() => {});
    },
    [adapter],
  );

  const deleteGoal = useCallback(
    (id: string) => {
      const goal = goalsRef.current.find((g) => g.id === id);
      if (!goal) return;
      let net = 0;
      for (const tx of transactions) {
        if (tx.categoryId !== goal.categoryId) continue;
        if (tx.mode === 'spent') net += tx.amountCents;
        else if (tx.mode === 'earned') net -= tx.amountCents;
      }
      if (net > 0) {
        addTransactions([
          {
            id: generateId('tx'),
            seriesId: null,
            mode: 'earned',
            amountCents: net,
            title: `Returned from ${goal.name}`,
            date: new Date().toISOString(),
            categoryId: null,
          },
        ]);
      }
      setGoals((g) => g.filter((x) => x.id !== id));
      adapter.deleteGoal(id).catch(() => {});
      const cat = getCategory(goal.categoryId);
      retireGoalCategory(goal.categoryId, goal.name, cat?.color ?? '#888');
      deleteCategory(goal.categoryId);
    },
    [transactions, addTransactions, adapter, deleteCategory, retireGoalCategory, getCategory],
  );

  const completeGoal = useCallback(
    (id: string) => {
      const goal = goalsRef.current.find((g) => g.id === id);
      if (!goal) return;
      setGoals((g) => g.filter((x) => x.id !== id));
      adapter.deleteGoal(id).catch(() => {});
      const cat = getCategory(goal.categoryId);
      retireGoalCategory(goal.categoryId, goal.name, cat?.color ?? '#888');
      deleteCategory(goal.categoryId);
    },
    [adapter, deleteCategory, retireGoalCategory, getCategory],
  );

  const contributeToGoal = useCallback(
    (id: string, cents: number) => {
      const goal = goalsRef.current.find((g) => g.id === id);
      if (!goal || cents <= 0) return;
      const tx: Transaction = {
        id: generateId('tx'),
        seriesId: null,
        mode: 'spent',
        amountCents: Math.round(cents),
        title: `Save toward ${goal.name}`,
        date: new Date().toISOString(),
        categoryId: goal.categoryId,
      };
      addTransactions([tx]);
    },
    [addTransactions],
  );

  const contributeSeriestoGoal = useCallback(
    (_id: string, txs: Transaction[]) => {
      if (txs.length === 0) return;
      addTransactions(txs);
    },
    [addTransactions],
  );

  const withdrawFromGoal = useCallback(
    (id: string, cents: number) => {
      const goal = goalsRef.current.find((g) => g.id === id);
      if (!goal || cents <= 0) return;
      const tx: Transaction = {
        id: generateId('tx'),
        seriesId: null,
        mode: 'earned',
        amountCents: Math.round(cents),
        title: `Withdraw from ${goal.name}`,
        date: new Date().toISOString(),
        categoryId: goal.categoryId,
      };
      addTransactions([tx]);
    },
    [addTransactions],
  );

  const replaceAll = useCallback(
    (gs: Goal[]) => {
      const prev = goalsRef.current;
      setGoals(gs);
      const prevIds = new Set(prev.map((g) => g.id));
      const nextIds = new Set(gs.map((g) => g.id));
      for (const g of gs) {
        if (!prevIds.has(g.id)) adapter.addGoal(g).catch(() => {});
      }
      for (const g of prev) {
        if (!nextIds.has(g.id)) adapter.deleteGoal(g.id).catch(() => {});
      }
    },
    [adapter],
  );

  const clearAll = useCallback(() => {
    const current = goalsRef.current;
    setGoals([]);
    for (const g of current) {
      adapter.deleteGoal(g.id).catch(() => {});
      // Retire (not just delete) each category, same as deleteGoal/completeGoal — otherwise
      // any transaction still referencing this category (e.g. from "Reset budget" clearing
      // goals but not transactions in the same gesture) permanently shows as an unresolvable
      // "Removed category" instead of falling back to the goal's retired name/color.
      const cat = getCategory(g.categoryId);
      retireGoalCategory(g.categoryId, g.name, cat?.color ?? '#888');
      deleteCategory(g.categoryId);
    }
  }, [adapter, deleteCategory, retireGoalCategory, getCategory]);

  const getGoalByCategory = useCallback(
    (categoryId: string | null) => {
      if (!categoryId) return null;
      return goals.find((g) => g.categoryId === categoryId) ?? null;
    },
    [goals],
  );

  const isRetiredGoalCategory = useCallback(
    (categoryId: string | null | undefined) => {
      if (!categoryId) return false;
      return retiredGoalCategories.has(categoryId);
    },
    [retiredGoalCategories],
  );

  const getRetiredGoalCategoryMeta = useCallback(
    (categoryId: string | null | undefined): { name: string; color: string } | null => {
      if (!categoryId) return null;
      return retiredGoalCategories.get(categoryId) ?? null;
    },
    [retiredGoalCategories],
  );

  const value = useMemo(
    () => ({
      goals,
      hydrated,
      addGoal,
      updateGoal,
      updateGoalCreatedAt,
      deleteGoal,
      completeGoal,
      contributeToGoal,
      contributeSeriestoGoal,
      withdrawFromGoal,
      replaceAll,
      clearAll,
      getGoalByCategory,
      isRetiredGoalCategory,
      getRetiredGoalCategoryMeta,
    }),
    [
      goals,
      hydrated,
      addGoal,
      updateGoal,
      updateGoalCreatedAt,
      deleteGoal,
      completeGoal,
      contributeToGoal,
      contributeSeriestoGoal,
      withdrawFromGoal,
      replaceAll,
      clearAll,
      getGoalByCategory,
      isRetiredGoalCategory,
      getRetiredGoalCategoryMeta,
    ],
  );

  return <GoalsContext.Provider value={value}>{children}</GoalsContext.Provider>;
}

export function useGoals() {
  const ctx = useContext(GoalsContext);
  if (!ctx) throw new Error('useGoals must be used inside GoalsProvider');
  return ctx;
}
