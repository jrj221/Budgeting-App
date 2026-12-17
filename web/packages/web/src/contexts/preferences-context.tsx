import { useBudgetPreferences } from './budget-preferences-context';

export function usePreferences(): {
  preferences: { requireNamedTransactions: boolean };
  setRequireNamedTransactions: (value: boolean) => void;
} {
  const { preferences, setRequireNamedTransactions } = useBudgetPreferences();
  return { preferences: { requireNamedTransactions: preferences.requireNamedTransactions }, setRequireNamedTransactions };
}
