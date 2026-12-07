import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useActiveBudgetKey, useBudgetPreferencesSync } from '@/storage/preferences-sync';
import { STORAGE_KEYS } from '@/storage/keys';

/**
 * Single source of truth for budget-scoped preferences that live as attrs on the server's
 * Budgets row — currently just requireNamedTransactions. (schemeId also lives on that row
 * server-side for other clients, but this app treats color scheme as a device-local display
 * preference — see theme-context.tsx — so it's read/written there instead, never through here.)
 */
type BudgetPreferences = {
  requireNamedTransactions: boolean;
};

type BudgetPreferencesContextValue = {
  preferences: BudgetPreferences;
  hydrated: boolean;
  setRequireNamedTransactions: (value: boolean) => void;
};

const DEFAULT_PREFERENCES: BudgetPreferences = {
  requireNamedTransactions: true,
};

const BudgetPreferencesContext = createContext<BudgetPreferencesContextValue | null>(null);

async function readLocalPreferences(): Promise<BudgetPreferences> {
  try {
    const rawPrefs = await AsyncStorage.getItem(STORAGE_KEYS.PREFERENCES);
    const requireNamedTransactions = rawPrefs
      ? { ...DEFAULT_PREFERENCES, ...(JSON.parse(rawPrefs) as Partial<BudgetPreferences>) }.requireNamedTransactions
      : DEFAULT_PREFERENCES.requireNamedTransactions;
    return { requireNamedTransactions };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

async function saveLocalPreferences(prefs: BudgetPreferences): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.PREFERENCES, JSON.stringify(prefs));
  } catch {
    // best-effort
  }
}

export function BudgetPreferencesProvider({ children }: { children: ReactNode }) {
  const { active, fetchRemote, pushRemote } = useBudgetPreferencesSync();
  const budgetKey = useActiveBudgetKey();
  const [preferences, setPreferences] = useState<BudgetPreferences>(DEFAULT_PREFERENCES);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setHydrated(false);
    if (!active) {
      readLocalPreferences().then((prefs) => {
        if (cancelled) return;
        setPreferences(prefs);
        setHydrated(true);
      });
      return () => {
        cancelled = true;
      };
    }
    fetchRemote()
      .then((remote) => {
        if (cancelled) return;
        if (remote) {
          setPreferences({ requireNamedTransactions: remote.requireNamedTransactions });
        }
        setHydrated(true);
      })
      .catch(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [budgetKey]);

  const setRequireNamedTransactions = useCallback(
    (value: boolean) => {
      const next = { ...preferences, requireNamedTransactions: value };
      setPreferences(next);
      if (active) pushRemote(next);
      else saveLocalPreferences(next);
    },
    [preferences, active, pushRemote],
  );

  const value = useMemo(
    () => ({ preferences, hydrated, setRequireNamedTransactions }),
    [preferences, hydrated, setRequireNamedTransactions],
  );

  return <BudgetPreferencesContext.Provider value={value}>{children}</BudgetPreferencesContext.Provider>;
}

export function useBudgetPreferences() {
  const ctx = useContext(BudgetPreferencesContext);
  if (!ctx) throw new Error('useBudgetPreferences must be used inside BudgetPreferencesProvider');
  return ctx;
}
