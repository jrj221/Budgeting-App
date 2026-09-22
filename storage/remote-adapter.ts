import { AppState, AppStateStatus } from 'react-native';
import { Category, Transaction } from '@/components/add-transaction-card.presenter';
import { Goal } from '@/utils/goal-calc';
import * as syncApi from '@/sync/api';
import { BudgetDataAdapter, BudgetSnapshot } from './adapter';

const POLL_INTERVAL_MS = 20_000;

/**
 * BudgetDataAdapter backed by the sync API for a specific shared/synced budget.
 * Mutations are fire-and-forget against the server (the caller already applied the
 * change optimistically to local React state before calling this adapter); polling
 * via onRemoteChange is the mechanism that reconciles with server truth and picks up
 * other members' changes.
 */
export class RemoteAdapter implements BudgetDataAdapter {
  private budgetId: string;

  constructor(budgetId: string) {
    this.budgetId = budgetId;
  }

  async hydrate(): Promise<{ transactions: Transaction[]; categories: Category[]; goals: Goal[] }> {
    const snapshot = await syncApi.getBudgetData(this.budgetId);
    return {
      transactions: snapshot.transactions,
      categories: snapshot.categories,
      goals: snapshot.goals,
    };
  }

  async addTransactions(txs: Transaction[]): Promise<void> {
    await Promise.all(txs.map((tx) => syncApi.createTransaction(this.budgetId, tx)));
  }

  async updateTransaction(id: string, patch: Partial<Transaction>): Promise<void> {
    await syncApi.updateTransaction(this.budgetId, id, patch as Omit<Transaction, 'id'>);
  }

  async deleteTransaction(id: string): Promise<void> {
    await syncApi.deleteTransaction(this.budgetId, id);
  }

  async addCategory(cat: Category): Promise<void> {
    await syncApi.createCategory(this.budgetId, cat);
  }

  async updateCategory(id: string, patch: Partial<Category>): Promise<void> {
    await syncApi.updateCategory(this.budgetId, id, patch as Omit<Category, 'id'>);
  }

  async deleteCategory(id: string): Promise<void> {
    await syncApi.deleteCategory(this.budgetId, id);
  }

  async addGoal(goal: Goal): Promise<void> {
    await syncApi.createGoal(this.budgetId, goal);
  }

  async updateGoal(id: string, patch: Partial<Goal>): Promise<void> {
    await syncApi.updateGoal(this.budgetId, id, patch as Omit<Goal, 'id'>);
  }

  async deleteGoal(id: string): Promise<void> {
    await syncApi.deleteGoal(this.budgetId, id);
  }

  onRemoteChange(cb: (snapshot: BudgetSnapshot) => void): () => void {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      if (stopped) return;
      try {
        const snapshot = await syncApi.getBudgetData(this.budgetId);
        if (!stopped) cb(snapshot);
      } catch {
        // transient network/auth error — next poll will retry
      }
      if (!stopped) timer = setTimeout(poll, POLL_INTERVAL_MS);
    };

    const onAppStateChange = (state: AppStateStatus) => {
      if (state === 'active') {
        if (timer) clearTimeout(timer);
        poll();
      } else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const subscription = AppState.addEventListener('change', onAppStateChange);
    poll();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      subscription.remove();
    };
  }
}
