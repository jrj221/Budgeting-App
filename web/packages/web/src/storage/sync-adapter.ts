import type { BudgetDataAdapter, BudgetSnapshot, Category, Goal, Transaction } from '@budget/shared';
import { fetchSnapshot, type SyncEntity, type SyncTable } from '../lib/supabase';
import { drainOutbox } from './drain-outbox';
import { LocalAdapter } from './local-adapter';
import { enqueue } from './outbox';

const POLL_INTERVAL_MS = 20_000;

function newOutboxId(): string {
  return `outbox-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Offline-first adapter. The in-browser store (LocalAdapter) is what the app reads and writes,
 * so everything works with no connection. Each mutation is also appended to a persistent outbox
 * and uploaded to Supabase as soon as possible; the outbox is retried when the browser comes
 * back online, when the tab becomes visible, and on every poll.
 *
 * Polling pulls the server's state (the other person's changes) into local storage — but only
 * when the outbox is empty and no local write happened during the fetch, so unsynced local edits
 * are never clobbered by an older server snapshot.
 */
export class SyncAdapter implements BudgetDataAdapter {
  private local = new LocalAdapter();
  private mutationCount = 0;

  hydrate() {
    return this.local.hydrate();
  }

  private record(table: SyncTable, entry: { kind: 'upsert'; entities: SyncEntity[] } | { kind: 'delete'; id: string }) {
    this.mutationCount++;
    if (entry.kind === 'upsert') {
      for (const entity of entry.entities) {
        enqueue({ id: newOutboxId(), table, kind: 'upsert', entity });
      }
    } else {
      enqueue({ id: newOutboxId(), table, kind: 'delete', entityId: entry.id });
    }
    drainOutbox().catch(() => {});
  }

  async addTransactions(txs: Transaction[]) {
    await this.local.addTransactions(txs);
    this.record('transactions', { kind: 'upsert', entities: txs });
  }

  async updateTransaction(id: string, patch: Partial<Transaction>) {
    await this.local.updateTransaction(id, patch);
    await this.recordUpdated('transactions', id, (d) => d.transactions);
  }

  async deleteTransaction(id: string) {
    await this.local.deleteTransaction(id);
    this.record('transactions', { kind: 'delete', id });
  }

  async addCategory(cat: Category) {
    await this.local.addCategory(cat);
    this.record('categories', { kind: 'upsert', entities: [cat] });
  }

  async updateCategory(id: string, patch: Partial<Category>) {
    await this.local.updateCategory(id, patch);
    await this.recordUpdated('categories', id, (d) => d.categories);
  }

  async deleteCategory(id: string) {
    await this.local.deleteCategory(id);
    this.record('categories', { kind: 'delete', id });
  }

  async addGoal(goal: Goal) {
    await this.local.addGoal(goal);
    this.record('goals', { kind: 'upsert', entities: [goal] });
  }

  async updateGoal(id: string, patch: Partial<Goal>) {
    await this.local.updateGoal(id, patch);
    await this.recordUpdated('goals', id, (d) => d.goals);
  }

  async deleteGoal(id: string) {
    await this.local.deleteGoal(id);
    this.record('goals', { kind: 'delete', id });
  }

  /** Upserts carry the whole entity, so after a patch re-read the merged result from local storage. */
  private async recordUpdated(
    table: SyncTable,
    id: string,
    pick: (d: Awaited<ReturnType<LocalAdapter['hydrate']>>) => (SyncEntity & { id: string })[],
  ) {
    const entity = pick(await this.local.hydrate()).find((e) => e.id === id);
    if (entity) this.record(table, { kind: 'upsert', entities: [entity] });
  }

  onRemoteChange(cb: (snapshot: BudgetSnapshot) => void): () => void {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (stopped) return;
      try {
        if (await drainOutbox()) {
          const startedAt = this.mutationCount;
          const remote = await fetchSnapshot();
          if (!stopped && startedAt === this.mutationCount) {
            await this.local.replaceAll(remote);
            cb({ ...remote, updatedAt: new Date().toISOString() });
          }
        }
      } catch (err) {
        // offline or transient failure — the next poll retries
        console.warn('Sync failed (will retry):', err);
      }
      if (!stopped) timer = setTimeout(poll, POLL_INTERVAL_MS);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') poll();
      else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };
    const onOnline = () => poll();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);

    poll();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
    };
  }
}
