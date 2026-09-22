// SOURCE OF TRUTH: web-apps/Budget/packages/shared/src/sync/types.ts — port changes here manually.

import { Category, Transaction } from '@/components/add-transaction-card.presenter';
import { Goal } from '@/utils/goal-calc';

export type BudgetSnapshot = {
  transactions: Transaction[];
  categories: Category[];
  goals: Goal[];
  updatedAt: string;
};

/**
 * Implemented once per storage backend (AsyncStorage vs. the sync API). Contexts call
 * through this interface instead of talking to AsyncStorage or fetch() directly, so
 * swapping between local-only and synced-budget modes is a matter of choosing which
 * adapter to hand them, not scattering `if (signedIn)` checks.
 */
export interface BudgetDataAdapter {
  hydrate(): Promise<{ transactions: Transaction[]; categories: Category[]; goals: Goal[] }>;

  addTransactions(txs: Transaction[]): Promise<void>;
  updateTransaction(id: string, patch: Partial<Transaction>): Promise<void>;
  deleteTransaction(id: string): Promise<void>;

  addCategory(cat: Category): Promise<void>;
  updateCategory(id: string, patch: Partial<Category>): Promise<void>;
  deleteCategory(id: string): Promise<void>;

  addGoal(goal: Goal): Promise<void>;
  updateGoal(id: string, patch: Partial<Goal>): Promise<void>;
  deleteGoal(id: string): Promise<void>;

  /** Only implemented by adapters that poll a remote source; local-only adapters omit this. */
  onRemoteChange?(cb: (snapshot: BudgetSnapshot) => void): () => void;
}
