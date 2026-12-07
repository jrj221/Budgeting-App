// SOURCE OF TRUTH: web-apps/Budget/packages/web/src/storage/migrate-guest-data.ts — port changes here manually.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError } from '@/api/client';
import * as syncApi from '@/sync/api';
import { loadStorageData, saveStorageData } from './index';

function migratedFlagKey(budgetId: string): string {
  return `budget:migrated:${budgetId}`;
}

/**
 * Uploads any local (signed-out) transactions/categories/goals into a newly-activated
 * budget, then clears them from local storage. Runs once per (device, budget) pair —
 * idempotent via a persisted flag, and safe to re-run after a partial failure, since
 * a duplicate create against an entity that already made it up collides as a 409
 * (backend's create handlers use a client-generated id + attribute_not_exists), which
 * this treats as "already there" rather than a fatal error.
 *
 * Called from budget-session-context's setActiveBudgetId, fire-and-forget — a failure
 * here just means local data stays put and the next activation of this budget retries.
 */
export async function migrateLocalDataToBudget(budgetId: string): Promise<void> {
  const flagKey = migratedFlagKey(budgetId);
  if ((await AsyncStorage.getItem(flagKey)) === 'true') return;

  const data = await loadStorageData();
  if (data.transactions.length === 0 && data.categories.length === 0 && data.goals.length === 0) {
    await AsyncStorage.setItem(flagKey, 'true');
    return;
  }

  // Categories and goals have no ordering dependency on each other, but transactions
  // reference categoryId, so they wait until both of those batches have landed. Within each
  // batch, requests fan out in parallel (capped) instead of one full round-trip at a time —
  // sequential awaits here directly added seconds to sign-in for anyone with more than a
  // handful of local rows to migrate (e.g. from testing with seeded sample data).
  await runWithConcurrency(data.categories, (cat) => createIfAbsent(() => syncApi.createCategory(budgetId, cat)));
  await runWithConcurrency(data.goals, (goal) => createIfAbsent(() => syncApi.createGoal(budgetId, goal)));
  await runWithConcurrency(data.transactions, (tx) => createIfAbsent(() => syncApi.createTransaction(budgetId, tx)));

  await saveStorageData({ transactions: [], categories: [], goals: [] });
  await AsyncStorage.setItem(flagKey, 'true');
}

async function createIfAbsent(fn: () => Promise<unknown>): Promise<void> {
  try {
    await fn();
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) return;
    throw err;
  }
}

const MIGRATION_CONCURRENCY = 8;

/** Runs `fn` over `items` with at most `MIGRATION_CONCURRENCY` requests in flight at once. */
async function runWithConcurrency<T>(items: T[], fn: (item: T) => Promise<void>): Promise<void> {
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const item = items[index++];
      await fn(item);
    }
  }
  await Promise.all(Array.from({ length: Math.min(MIGRATION_CONCURRENCY, items.length) }, worker));
}
