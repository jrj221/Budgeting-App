import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { COLOR_SCHEMES, DEFAULT_COLOR_SCHEME_ID } from '@/constants/colors';
import { useActiveBudgetKey, useBudgetPreferencesSync } from '@/storage/preferences-sync';
import { STORAGE_KEYS } from '@/storage/keys';

/**
 * Single source of truth for the two budget-scoped preferences that live together as
 * attrs on the server's Budgets row (requireNamedTransactions, schemeId) — consolidated
 * here so pushing an update to one never clobbers the other with a stale value.
 * theme-context and preferences-context both read/write through this.
 */
type BudgetPreferences = {
  requireNamedTransactions: boolean;
  schemeId: string;
};

type BudgetPreferencesContextValue = {
  preferences: BudgetPreferences;
  hydrated: boolean;
  setRequireNamedTransactions: (value: boolean) => void;
  setSchemeId: (id: string) => void;
};

const DEFAULT_PREFERENCES: BudgetPreferences = {
  requireNamedTransactions: true,
  schemeId: DEFAULT_COLOR_SCHEME_ID,
};

const BudgetPreferencesContext = createContext<BudgetPreferencesContextValue | null>(null);

async function readLocalPreferences(): Promise<BudgetPreferences> {
  try {
    const [rawPrefs, rawScheme] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.PREFERENCES),
      AsyncStorage.getItem(STORAGE_KEYS.SCHEME_ID),
    ]);
    const requireNamedTransactions = rawPrefs
      ? { ...DEFAULT_PREFERENCES, ...(JSON.parse(rawPrefs) as Partial<BudgetPreferences>) }.requireNamedTransactions
      : DEFAULT_PREFERENCES.requireNamedTransactions;
    const schemeId = rawScheme && COLOR_SCHEMES.some((s) => s.id === rawScheme) ? rawScheme : DEFAULT_COLOR_SCHEME_ID;
    return { requireNamedTransactions, schemeId };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

async function saveLocalPreferences(prefs: BudgetPreferences): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.PREFERENCES, JSON.stringify({ requireNamedTransactions: prefs.requireNamedTransactions }));
    await AsyncStorage.setItem(STORAGE_KEYS.SCHEME_ID, prefs.schemeId);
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
          setPreferences({
            requireNamedTransactions: remote.requireNamedTransactions,
            schemeId: COLOR_SCHEMES.some((s) => s.id === remote.schemeId) ? remote.schemeId : DEFAULT_COLOR_SCHEME_ID,
          });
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

  const commit = useCallback(
    (next: BudgetPreferences) => {
      setPreferences(next);
      if (active) pushRemote(next);
      else saveLocalPreferences(next);
    },
    [active, pushRemote],
  );

  const setRequireNamedTransactions = useCallback(
    (value: boolean) => commit({ ...preferences, requireNamedTransactions: value }),
    [preferences, commit],
  );

  const setSchemeId = useCallback(
    (id: string) => {
      if (!COLOR_SCHEMES.some((s) => s.id === id)) return;
      commit({ ...preferences, schemeId: id });
    },
    [preferences, commit],
  );

  const value = useMemo(
    () => ({ preferences, hydrated, setRequireNamedTransactions, setSchemeId }),
    [preferences, hydrated, setRequireNamedTransactions, setSchemeId],
  );

  return <BudgetPreferencesContext.Provider value={value}>{children}</BudgetPreferencesContext.Provider>;
}

export function useBudgetPreferences() {
  const ctx = useContext(BudgetPreferencesContext);
  if (!ctx) throw new Error('useBudgetPreferences must be used inside BudgetPreferencesProvider');
  return ctx;
}
