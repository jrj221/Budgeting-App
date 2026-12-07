import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { STORAGE_KEYS } from '@/storage/keys';

/**
 * Single source of truth for app preferences — currently just requireNamedTransactions.
 * Stored on-device only (each phone keeps its own); color scheme lives in theme-context.tsx.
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
  const [preferences, setPreferences] = useState<BudgetPreferences>(DEFAULT_PREFERENCES);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    readLocalPreferences().then((prefs) => {
      if (cancelled) return;
      setPreferences(prefs);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setRequireNamedTransactions = useCallback(
    (value: boolean) => {
      const next = { ...preferences, requireNamedTransactions: value };
      setPreferences(next);
      saveLocalPreferences(next);
    },
    [preferences],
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
