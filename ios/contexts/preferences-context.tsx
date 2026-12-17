import { useBudgetPreferences } from './budget-preferences-context';

export function usePreferences(): {
  preferences: { requireNamedTransactions: boolean };
  hydrated: boolean;
  setRequireNamedTransactions: (value: boolean) => void;
} {
  const { preferences, hydrated, setRequireNamedTransactions } = useBudgetPreferences();
  return {
    preferences: { requireNamedTransactions: preferences.requireNamedTransactions },
    hydrated,
    setRequireNamedTransactions,
  };
}
