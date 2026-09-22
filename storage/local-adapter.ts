import { Category, Transaction } from '@/components/add-transaction-card.presenter';
import { Goal } from '@/utils/goal-calc';
import { loadStorageData, saveStorageData } from './index';
import { BudgetDataAdapter } from './adapter';

/**
 * BudgetDataAdapter backed by AsyncStorage — the signed-out / no-active-budget path.
 * Wraps the same loadStorageData/saveStorageData calls the app has always used, so
 * signed-out behavior is unchanged (byte-for-byte the same AsyncStorage keys/format).
 */
export class LocalAdapter implements BudgetDataAdapter {
  async hydrate(): Promise<{ transactions: Transaction[]; categories: Category[]; goals: Goal[] }> {
    const data = await loadStorageData();
    return { transactions: data.transactions, categories: data.categories, goals: data.goals };
  }

  async addTransactions(txs: Transaction[]): Promise<void> {
    const { transactions } = await loadStorageData();
    await saveStorageData({ transactions: [...transactions, ...txs] });
  }

  async updateTransaction(id: string, patch: Partial<Transaction>): Promise<void> {
    const { transactions } = await loadStorageData();
    await saveStorageData({ transactions: transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  }

  async deleteTransaction(id: string): Promise<void> {
    const { transactions } = await loadStorageData();
    await saveStorageData({ transactions: transactions.filter((t) => t.id !== id) });
  }

  async addCategory(cat: Category): Promise<void> {
    const { categories } = await loadStorageData();
    await saveStorageData({ categories: [...categories, cat] });
  }

  async updateCategory(id: string, patch: Partial<Category>): Promise<void> {
    const { categories } = await loadStorageData();
    await saveStorageData({ categories: categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  }

  async deleteCategory(id: string): Promise<void> {
    const { categories } = await loadStorageData();
    await saveStorageData({ categories: categories.filter((c) => c.id !== id) });
  }

  async addGoal(goal: Goal): Promise<void> {
    const { goals } = await loadStorageData();
    await saveStorageData({ goals: [...goals, goal] });
  }

  async updateGoal(id: string, patch: Partial<Goal>): Promise<void> {
    const { goals } = await loadStorageData();
    await saveStorageData({ goals: goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) });
  }

  async deleteGoal(id: string): Promise<void> {
    const { goals } = await loadStorageData();
    await saveStorageData({ goals: goals.filter((g) => g.id !== id) });
  }

  // No onRemoteChange — local-only, nothing to poll.
}
