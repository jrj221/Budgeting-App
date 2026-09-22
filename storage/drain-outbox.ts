// SOURCE OF TRUTH: web-apps/Budget/packages/web/src/storage/drain-outbox.ts — port changes here manually.

import { ApiError } from '@/api/client';
import * as syncApi from '@/sync/api';
import { readOutbox, writeOutbox } from './outbox';
import type { OutboxEntry } from './outbox-types';

let draining = false;

/**
 * Replays queued mutations in order, stopping at the first real failure (network still
 * down, 5xx, etc.) and leaving it plus everything after it queued for the next attempt.
 * Module-level and keyed by each entry's own budgetId — a write queued against budget A
 * still replays against A even if the user has since switched to budget B, so this is
 * deliberately not scoped to any single RemoteAdapter instance.
 */
export async function drainOutbox(): Promise<void> {
  if (draining) return;
  draining = true;
  try {
    const entries = await readOutbox();
    for (let i = 0; i < entries.length; i++) {
      const ok = await replay(entries[i]);
      if (!ok) {
        await writeOutbox(entries.slice(i));
        return;
      }
    }
    await writeOutbox([]);
  } finally {
    draining = false;
  }
}

async function replay(entry: OutboxEntry): Promise<boolean> {
  try {
    switch (entry.kind) {
      case 'addTransaction':
        await syncApi.createTransaction(entry.budgetId, entry.payload);
        break;
      case 'updateTransaction':
        await syncApi.updateTransaction(entry.budgetId, entry.entityId, entry.patch as never);
        break;
      case 'deleteTransaction':
        await syncApi.deleteTransaction(entry.budgetId, entry.entityId);
        break;
      case 'addCategory':
        await syncApi.createCategory(entry.budgetId, entry.payload);
        break;
      case 'updateCategory':
        await syncApi.updateCategory(entry.budgetId, entry.entityId, entry.patch as never);
        break;
      case 'deleteCategory':
        await syncApi.deleteCategory(entry.budgetId, entry.entityId);
        break;
      case 'addGoal':
        await syncApi.createGoal(entry.budgetId, entry.payload);
        break;
      case 'updateGoal':
        await syncApi.updateGoal(entry.budgetId, entry.entityId, entry.patch as never);
        break;
      case 'deleteGoal':
        await syncApi.deleteGoal(entry.budgetId, entry.entityId);
        break;
    }
    return true;
  } catch (err) {
    // A queued create colliding with one that already landed (e.g. also replayed by an
    // earlier partial drain) is success-equivalent, not a real failure.
    if (err instanceof ApiError && err.status === 409) return true;
    return false;
  }
}
