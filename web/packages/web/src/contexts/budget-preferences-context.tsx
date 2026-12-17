import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { STORAGE_KEYS } from '../storage/keys';

/**
 * Single source of truth for app preferences — currently just requireNamedTransactions.
 * Stored in this browser only (each device keeps its own); color scheme lives in theme-context.tsx.
 */
type BudgetPreferences = {
  requireNamedTransactions: boolean;
};

type BudgetPreferencesContextValue = {
  preferences: BudgetPreferences;
  setRequireNamedTransactions: (value: boolean) => void;
};

const DEFAULT_PREFERENCES: BudgetPreferences = {
  requireNamedTransactions: true,
};

const BudgetPreferencesContext = createContext<BudgetPreferencesContextValue | null>(null);

function readLocalPreferences(): BudgetPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.PREFERENCES);
    return raw ? { ...DEFAULT_PREFERENCES, ...(JSON.parse(raw) as Partial<BudgetPreferences>) } : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function BudgetPreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<BudgetPreferences>(readLocalPreferences);

  const setRequireNamedTransactions = useCallback((value: boolean) => {
    const next = { requireNamedTransactions: value };
    setPreferences(next);
    try {
      window.localStorage.setItem(STORAGE_KEYS.PREFERENCES, JSON.stringify(next));
    } catch {
      // best-effort
    }
  }, []);

  const value = useMemo(
    () => ({ preferences, setRequireNamedTransactions }),
    [preferences, setRequireNamedTransactions],
  );

  return <BudgetPreferencesContext.Provider value={value}>{children}</BudgetPreferencesContext.Provider>;
}

export function useBudgetPreferences() {
  const ctx = useContext(BudgetPreferencesContext);
  if (!ctx) throw new Error('useBudgetPreferences must be used inside BudgetPreferencesProvider');
  return ctx;
}
