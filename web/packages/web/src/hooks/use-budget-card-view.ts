import { useCallback, useState } from 'react';
import { STORAGE_KEYS } from '../storage/keys';

export type BudgetCardView = 'bar' | 'fill';

function readInitial(): BudgetCardView {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.BUDGET_CARD_VIEW);
    return raw === 'fill' ? 'fill' : 'bar';
  } catch {
    return 'bar';
  }
}

/**
 * Device-local display preference for the Home page's Budget card (progress bars vs.
 * "fill" bottle visualization) — not budget data, so it's plain localStorage rather than
 * something synced to the budget sheet.
 */
export function useBudgetCardView(): [BudgetCardView, (view: BudgetCardView) => void] {
  const [view, setViewState] = useState<BudgetCardView>(readInitial);

  const setView = useCallback((next: BudgetCardView) => {
    setViewState(next);
    try {
      window.localStorage.setItem(STORAGE_KEYS.BUDGET_CARD_VIEW, next);
    } catch {
      // best-effort
    }
  }, []);

  return [view, setView];
}
