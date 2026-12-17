import type { BudgetDataAdapter, Category, Goal, Transaction } from '@budget/shared';
import { loadStorageData, saveStorageData } from './local-storage';

/**
 * BudgetDataAdapter backed by localStorage — the in-browser store (also the offline-first cache
 * underneath SyncAdapter). Wraps loadStorageData/saveStorageData.
 */
export class LocalAdapter implements BudgetDataAdapter {
  async hydrate(): Promise<{ transactions: Transaction[]; categories: Category[]; goals: Goal[] }> {
    const data = loadStorageData();
    return { transactions: data.transactions, categories: data.categories, goals: data.goals };
  }

  async addTransactions(txs: Transaction[]): Promise<void> {
    const { transactions } = loadStorageData();
    saveStorageData({ transactions: [...transactions, ...txs] });
  }

  async updateTransaction(id: string, patch: Partial<Transaction>): Promise<void> {
    const { transactions } = loadStorageData();
    saveStorageData({ transactions: transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  }

  async deleteTransaction(id: string): Promise<void> {
    const { transactions } = loadStorageData();
    saveStorageData({ transactions: transactions.filter((t) => t.id !== id) });
  }

  async addCategory(cat: Category): Promise<void> {
    const { categories } = loadStorageData();
    saveStorageData({ categories: [...categories, cat] });
  }

  async updateCategory(id: string, patch: Partial<Category>): Promise<void> {
    const { categories } = loadStorageData();
    saveStorageData({ categories: categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  }

  async deleteCategory(id: string): Promise<void> {
    const { categories } = loadStorageData();
    saveStorageData({ categories: categories.filter((c) => c.id !== id) });
  }

  async addGoal(goal: Goal): Promise<void> {
    const { goals } = loadStorageData();
    saveStorageData({ goals: [...goals, goal] });
  }

  async updateGoal(id: string, patch: Partial<Goal>): Promise<void> {
    const { goals } = loadStorageData();
    saveStorageData({ goals: goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) });
  }

  async deleteGoal(id: string): Promise<void> {
    const { goals } = loadStorageData();
    saveStorageData({ goals: goals.filter((g) => g.id !== id) });
  }

  /** Overwrites the in-browser copy with a snapshot pulled from the server. */
  async replaceAll(data: { transactions: Transaction[]; categories: Category[]; goals: Goal[] }): Promise<void> {
    saveStorageData(data);
  }

  // No onRemoteChange — local-only, nothing to poll.
}
