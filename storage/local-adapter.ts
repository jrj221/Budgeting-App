import { Category, Transaction } from '@/components/add-transaction-card.presenter';
import { Goal } from '@/utils/goal-calc';
import { loadStorageData, saveStorageData } from './index';
import { BudgetDataAdapter } from './adapter';

/**
 * BudgetDataAdapter backed by AsyncStorage — the on-device store (also the offline-first cache underneath SyncAdapter).
 * Wraps loadStorageData/saveStorageData (same AsyncStorage keys/format as always).
 *
 * Every mutating call is chained through `queue`, serializing all read-modify-write
 * operations. Without this, firing several mutations back-to-back (e.g. seeding sample
 * data — a dozen+ addCategory/addGoal calls in one tick) races: each call's
 * loadStorageData() can read the disk before an earlier call's saveStorageData() has
 * written back, so whichever write lands last silently discards the others' additions.
 */
export class LocalAdapter implements BudgetDataAdapter {
  private queue: Promise<unknown> = Promise.resolve();

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const result = this.queue.then(fn);
    this.queue = result.catch(() => {});
    return result;
  }

  async hydrate(): Promise<{ transactions: Transaction[]; categories: Category[]; goals: Goal[] }> {
    const data = await loadStorageData();
    return { transactions: data.transactions, categories: data.categories, goals: data.goals };
  }

  addTransactions(txs: Transaction[]): Promise<void> {
    return this.enqueue(async () => {
      const { transactions } = await loadStorageData();
      await saveStorageData({ transactions: [...transactions, ...txs] });
    });
  }

  updateTransaction(id: string, patch: Partial<Transaction>): Promise<void> {
    return this.enqueue(async () => {
      const { transactions } = await loadStorageData();
      await saveStorageData({ transactions: transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
    });
  }

  deleteTransaction(id: string): Promise<void> {
    return this.enqueue(async () => {
      const { transactions } = await loadStorageData();
      await saveStorageData({ transactions: transactions.filter((t) => t.id !== id) });
    });
  }

  addCategory(cat: Category): Promise<void> {
    return this.enqueue(async () => {
      const { categories } = await loadStorageData();
      await saveStorageData({ categories: [...categories, cat] });
    });
  }

  updateCategory(id: string, patch: Partial<Category>): Promise<void> {
    return this.enqueue(async () => {
      const { categories } = await loadStorageData();
      await saveStorageData({ categories: categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
    });
  }

  deleteCategory(id: string): Promise<void> {
    return this.enqueue(async () => {
      const { categories } = await loadStorageData();
      await saveStorageData({ categories: categories.filter((c) => c.id !== id) });
    });
  }

  addGoal(goal: Goal): Promise<void> {
    return this.enqueue(async () => {
      const { goals } = await loadStorageData();
      await saveStorageData({ goals: [...goals, goal] });
    });
  }

  updateGoal(id: string, patch: Partial<Goal>): Promise<void> {
    return this.enqueue(async () => {
      const { goals } = await loadStorageData();
      await saveStorageData({ goals: goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) });
    });
  }

  deleteGoal(id: string): Promise<void> {
    return this.enqueue(async () => {
      const { goals } = await loadStorageData();
      await saveStorageData({ goals: goals.filter((g) => g.id !== id) });
    });
  }

  /** Overwrites the on-device copy with a snapshot pulled from the server. */
  replaceAll(data: { transactions: Transaction[]; categories: Category[]; goals: Goal[] }): Promise<void> {
    return this.enqueue(() => saveStorageData(data));
  }

  // No onRemoteChange — local-only, nothing to poll.
}
