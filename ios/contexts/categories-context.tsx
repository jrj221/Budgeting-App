import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  Category,
  createCategory,
  DEFAULT_CATEGORIES,
  isCategoryNameValid,
} from '@/components/add-transaction-card.presenter';
import { pickNextCategoryColor } from '@/constants/colors';
import { useActiveDataAdapter } from '@/storage/storage-provider';
import { sameEntities } from '@/utils/same-entities';

type CategoriesContextValue = {
  categories: Category[];
  hydrated: boolean;
  addCategory: (name: string, color?: string, isGoal?: boolean, icon?: string) => Category | null;
  deleteCategory: (id: string) => void;
  renameCategory: (id: string, name: string) => void;
  setCategoryColor: (id: string, color: string) => void;
  setCategoryIcon: (id: string, icon: string) => void;
  setCategoryBudget: (
    id: string,
    weeklyCents: number | null,
    monthlyOverrideCents: number | null,
  ) => void;
  /** Patch arbitrary fields (rollover settings, fund deposits, ...). */
  updateCategory: (id: string, patch: Partial<Category>) => void;
  /** Creates a fund (a non-resetting balance) with an optional starting amount. */
  addFund: (name: string, startCents: number, color?: string) => Category | null;
  replaceAll: (cats: Category[]) => void;
  getCategory: (id: string | null) => Category | null;
};

const CategoriesContext = createContext<CategoriesContextValue | null>(null);

/**
 * The built-in categories only live in memory until something persists them — if only *other*
 * categories get saved (e.g. seeding sample data adds extras), the next load would come back
 * without the defaults and every transaction pointing at them would show as "Removed category".
 * So: an empty store gets the full default set, and any default that stored transactions still
 * reference but that is missing is restored. Returns the merged list plus what needs persisting.
 */
function withDefaults(cats: Category[], transactions: { categoryId: string | null }[]) {
  if (cats.length === 0) return { next: DEFAULT_CATEGORIES, added: DEFAULT_CATEGORIES };
  const referenced = new Set(transactions.map((t) => t.categoryId));
  const have = new Set(cats.map((c) => c.id));
  const added = DEFAULT_CATEGORIES.filter((d) => !have.has(d.id) && referenced.has(d.id));
  return added.length > 0 ? { next: [...cats, ...added], added } : { next: cats, added };
}

export function CategoriesProvider({ children }: { children: ReactNode }) {
  const adapter = useActiveDataAdapter();
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [hydrated, setHydrated] = useState(false);
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;

  // Re-hydrate whenever the active adapter changes .
  // The LocalAdapter's hydrate() runs loadStorageData(), which is what triggers the
  // migration chain — same as this context used to do directly.
  useEffect(() => {
    let cancelled = false;
    setHydrated(false);
    adapter
      .hydrate()
      .then(({ categories: cats, transactions }) => {
        if (cancelled) return;
        const { next, added } = withDefaults(cats, transactions);
        for (const cat of added) adapter.addCategory(cat).catch(() => {});
        setCategories(next);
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
      const { next, added } = withDefaults(snapshot.categories, snapshot.transactions);
      for (const cat of added) adapter.addCategory(cat).catch(() => {});
      setCategories((prev) => (sameEntities(prev, next) ? prev : next));
    });
  }, [adapter]);

  const addCategory = useCallback(
    (name: string, color?: string, isGoal = false, icon?: string): Category | null => {
      const existing = categoriesRef.current;
      if (!isCategoryNameValid(name, existing)) return null;
      const finalColor = color ?? pickNextCategoryColor(existing.map((c) => c.color));
      const created = createCategory(name, finalColor, isGoal, icon ?? 'tag');
      setCategories((cur) => (isCategoryNameValid(name, cur) ? [...cur, created] : cur));
      adapter.addCategory(created).catch(() => {});
      return created;
    },
    [adapter],
  );

  const deleteCategory = useCallback(
    (id: string) => {
      setCategories((existing) => existing.filter((c) => c.id !== id));
      adapter.deleteCategory(id).catch(() => {});
    },
    [adapter],
  );

  const renameCategory = useCallback(
    (id: string, name: string) => {
      const trimmed = name.trim();
      if (trimmed.length === 0) return;
      setCategories((existing) => existing.map((c) => (c.id === id ? { ...c, name: trimmed } : c)));
      adapter.updateCategory(id, { name: trimmed }).catch(() => {});
    },
    [adapter],
  );

  const setCategoryColor = useCallback(
    (id: string, color: string) => {
      setCategories((existing) => existing.map((c) => (c.id === id ? { ...c, color } : c)));
      adapter.updateCategory(id, { color }).catch(() => {});
    },
    [adapter],
  );

  const setCategoryIcon = useCallback(
    (id: string, icon: string) => {
      setCategories((existing) => existing.map((c) => (c.id === id ? { ...c, icon } : c)));
      adapter.updateCategory(id, { icon }).catch(() => {});
    },
    [adapter],
  );

  const setCategoryBudget = useCallback(
    (id: string, weeklyCents: number | null, monthlyOverrideCents: number | null) => {
      setCategories((existing) =>
        existing.map((c) => (c.id === id ? { ...c, weeklyBudgetCents: weeklyCents, monthlyOverrideCents } : c)),
      );
      adapter.updateCategory(id, { weeklyBudgetCents: weeklyCents, monthlyOverrideCents }).catch(() => {});
    },
    [adapter],
  );

  const updateCategory = useCallback(
    (id: string, patch: Partial<Category>) => {
      setCategories((existing) => existing.map((c) => (c.id === id ? { ...c, ...patch } : c)));
      adapter.updateCategory(id, patch).catch(() => {});
    },
    [adapter],
  );

  const addFund = useCallback(
    (name: string, startCents: number, color?: string): Category | null => {
      const existing = categoriesRef.current;
      if (!isCategoryNameValid(name, existing)) return null;
      const created: Category = {
        ...createCategory(name, color ?? pickNextCategoryColor(existing.map((c) => c.color)), false, 'piggy-bank'),
        isFund: true,
        fundDepositedCents: Math.max(0, startCents),
      };
      setCategories((cur) => (isCategoryNameValid(name, cur) ? [...cur, created] : cur));
      adapter.addCategory(created).catch(() => {});
      return created;
    },
    [adapter],
  );

  const replaceAll = useCallback(
    (cats: Category[]) => {
      const prev = categoriesRef.current;
      setCategories(cats);
      const prevIds = new Set(prev.map((c) => c.id));
      const nextIds = new Set(cats.map((c) => c.id));
      for (const cat of cats) {
        if (!prevIds.has(cat.id)) adapter.addCategory(cat).catch(() => {});
      }
      for (const cat of prev) {
        if (!nextIds.has(cat.id)) adapter.deleteCategory(cat.id).catch(() => {});
      }
    },
    [adapter],
  );

  const getCategory = useCallback(
    (id: string | null) => (id ? categories.find((c) => c.id === id) ?? null : null),
    [categories],
  );

  const value = useMemo(
    () => ({
      categories,
      hydrated,
      addCategory,
      deleteCategory,
      renameCategory,
      setCategoryColor,
      setCategoryIcon,
      setCategoryBudget,
      updateCategory,
      addFund,
      replaceAll,
      getCategory,
    }),
    [
      categories,
      hydrated,
      addCategory,
      deleteCategory,
      renameCategory,
      setCategoryColor,
      setCategoryIcon,
      setCategoryBudget,
      updateCategory,
      addFund,
      replaceAll,
      getCategory,
    ],
  );

  return <CategoriesContext.Provider value={value}>{children}</CategoriesContext.Provider>;
}

export function useCategories() {
  const ctx = useContext(CategoriesContext);
  if (!ctx) throw new Error('useCategories must be used inside CategoriesProvider');
  return ctx;
}
