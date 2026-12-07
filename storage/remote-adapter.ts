import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, AppStateStatus } from 'react-native';
import { Category, Transaction } from '@/components/add-transaction-card.presenter';
import { Goal } from '@/utils/goal-calc';
import * as syncApi from '@/sync/api';
import { BudgetDataAdapter, BudgetSnapshot } from './adapter';
import { drainOutbox } from './drain-outbox';
import { enqueue } from './outbox';

const POLL_INTERVAL_MS = 20_000;

function newOutboxId(): string {
  return `outbox-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function cacheKey(budgetId: string): string {
  return `budget:remote-cache:${budgetId}`;
}

async function readCache(budgetId: string): Promise<BudgetSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(budgetId));
    return raw ? (JSON.parse(raw) as BudgetSnapshot) : null;
  } catch {
    return null;
  }
}

async function writeCache(budgetId: string, snapshot: BudgetSnapshot): Promise<void> {
  try {
    await AsyncStorage.setItem(cacheKey(budgetId), JSON.stringify(snapshot));
  } catch {
    // best-effort
  }
}

/**
 * BudgetDataAdapter backed by the sync API for a specific shared/synced budget.
 * Mutations are optimistic — the caller already applied the change to local React state
 * before calling this adapter. If the underlying request fails (offline, 5xx, etc.), the
 * mutation is queued to the outbox and this still resolves normally: no context has
 * failure-handling UI today, so surfacing a rejection here would just hit an existing
 * `.catch(() => {})` with no visible difference — resolving keeps all retry logic
 * centralized in the adapter/outbox rather than pushed onto every calling context.
 * Accepted limitation: a failed-and-queued write looks identical to a successful one in
 * the UI until a sync-status indicator exists.
 *
 * Polling via onRemoteChange is the mechanism that reconciles with server truth and picks
 * up other members' changes; it also drains the outbox on every successful poll, as a
 * fallback for a missed NetInfo reconnect event.
 *
 * hydrate() is stale-while-revalidate: it returns a locally-cached snapshot instantly
 * when one exists (no network round-trip on the hot path — this is what makes opening
 * History/Overview for an already-visited budget feel instant instead of blocking on a
 * fetch), and falls back to a live fetch only when there's no cache yet (first-ever
 * open of this budget on this device). Either way, onRemoteChange's first poll (fired
 * immediately on mount by callers) refreshes it moments later and updates the cache, so
 * the UI is never stuck on stale data for more than one poll interval.
 */
export class RemoteAdapter implements BudgetDataAdapter {
  private budgetId: string;

  constructor(budgetId: string) {
    this.budgetId = budgetId;
  }

  async hydrate(): Promise<{ transactions: Transaction[]; categories: Category[]; goals: Goal[] }> {
    const cached = await readCache(this.budgetId);
    if (cached) {
      return {
        transactions: cached.transactions,
        categories: cached.categories,
        goals: cached.goals,
      };
    }
    const snapshot = await syncApi.getBudgetData(this.budgetId);
    writeCache(this.budgetId, snapshot).catch(() => {});
    return {
      transactions: snapshot.transactions,
      categories: snapshot.categories,
      goals: snapshot.goals,
    };
  }

  async addTransactions(txs: Transaction[]): Promise<void> {
    await Promise.all(
      txs.map((tx) =>
        syncApi.createTransaction(this.budgetId, tx).catch(() =>
          enqueue({ id: newOutboxId(), queuedAt: new Date().toISOString(), budgetId: this.budgetId, kind: 'addTransaction', payload: tx })
        )
      )
    );
  }

  async updateTransaction(id: string, patch: Partial<Transaction>): Promise<void> {
    await syncApi.updateTransaction(this.budgetId, id, patch as Omit<Transaction, 'id'>).catch(() =>
      enqueue({ id: newOutboxId(), queuedAt: new Date().toISOString(), budgetId: this.budgetId, kind: 'updateTransaction', entityId: id, patch })
    );
  }

  async deleteTransaction(id: string): Promise<void> {
    await syncApi.deleteTransaction(this.budgetId, id).catch(() =>
      enqueue({ id: newOutboxId(), queuedAt: new Date().toISOString(), budgetId: this.budgetId, kind: 'deleteTransaction', entityId: id })
    );
  }

  async addCategory(cat: Category): Promise<void> {
    await syncApi.createCategory(this.budgetId, cat).catch(() =>
      enqueue({ id: newOutboxId(), queuedAt: new Date().toISOString(), budgetId: this.budgetId, kind: 'addCategory', payload: cat })
    );
  }

  async updateCategory(id: string, patch: Partial<Category>): Promise<void> {
    await syncApi.updateCategory(this.budgetId, id, patch as Omit<Category, 'id'>).catch(() =>
      enqueue({ id: newOutboxId(), queuedAt: new Date().toISOString(), budgetId: this.budgetId, kind: 'updateCategory', entityId: id, patch })
    );
  }

  async deleteCategory(id: string): Promise<void> {
    await syncApi.deleteCategory(this.budgetId, id).catch(() =>
      enqueue({ id: newOutboxId(), queuedAt: new Date().toISOString(), budgetId: this.budgetId, kind: 'deleteCategory', entityId: id })
    );
  }

  async addGoal(goal: Goal): Promise<void> {
    await syncApi.createGoal(this.budgetId, goal).catch(() =>
      enqueue({ id: newOutboxId(), queuedAt: new Date().toISOString(), budgetId: this.budgetId, kind: 'addGoal', payload: goal })
    );
  }

  async updateGoal(id: string, patch: Partial<Goal>): Promise<void> {
    await syncApi.updateGoal(this.budgetId, id, patch as Omit<Goal, 'id'>).catch(() =>
      enqueue({ id: newOutboxId(), queuedAt: new Date().toISOString(), budgetId: this.budgetId, kind: 'updateGoal', entityId: id, patch })
    );
  }

  async deleteGoal(id: string): Promise<void> {
    await syncApi.deleteGoal(this.budgetId, id).catch(() =>
      enqueue({ id: newOutboxId(), queuedAt: new Date().toISOString(), budgetId: this.budgetId, kind: 'deleteGoal', entityId: id })
    );
  }

  onRemoteChange(cb: (snapshot: BudgetSnapshot) => void): () => void {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      if (stopped) return;
      try {
        const snapshot = await syncApi.getBudgetData(this.budgetId);
        await drainOutbox();
        writeCache(this.budgetId, snapshot).catch(() => {});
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
