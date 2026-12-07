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
 * Implemented once per storage backend (on-device only vs. on-device + Supabase sync). Contexts call
 * through this interface instead of talking to AsyncStorage or fetch() directly, so
 * switching between local-only and synced modes is just a matter of which adapter they get.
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
