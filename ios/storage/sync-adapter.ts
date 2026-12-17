import NetInfo from '@react-native-community/netinfo';
import { AppState, AppStateStatus } from 'react-native';
import { Category, Transaction } from '@/components/add-transaction-card.presenter';
import { fetchSnapshot, SyncEntity, SyncTable } from '@/lib/supabase';
import { Goal } from '@/utils/goal-calc';
import { BudgetDataAdapter, BudgetSnapshot } from './adapter';
import { drainOutbox } from './drain-outbox';
import { LocalAdapter } from './local-adapter';
import { enqueue } from './outbox';

const POLL_INTERVAL_MS = 20_000;

function newOutboxId(): string {
  return `outbox-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Offline-first adapter. The on-device store (LocalAdapter) is what the app reads and writes,
 * so everything works with no connection. Each mutation is also appended to a persistent outbox
 * and uploaded to Supabase as soon as possible; the outbox is retried on reconnect, on app
 * foreground, and on every poll.
 *
 * Polling pulls the server's state (other phone's changes) into local storage — but only when
 * the outbox is empty and no local write happened during the fetch, so unsynced local edits are
 * never clobbered by an older server snapshot.
 */
export class SyncAdapter implements BudgetDataAdapter {
  private local = new LocalAdapter();
  private mutationCount = 0;

  hydrate() {
    return this.local.hydrate();
  }

  private async record(table: SyncTable, entry: { kind: 'upsert'; entities: SyncEntity[] } | { kind: 'delete'; id: string }) {
    this.mutationCount++;
    if (entry.kind === 'upsert') {
      for (const entity of entry.entities) {
        await enqueue({ id: newOutboxId(), table, kind: 'upsert', entity });
      }
    } else {
      await enqueue({ id: newOutboxId(), table, kind: 'delete', entityId: entry.id });
    }
    drainOutbox().catch(() => {});
  }

  async addTransactions(txs: Transaction[]) {
    await this.local.addTransactions(txs);
    await this.record('transactions', { kind: 'upsert', entities: txs });
  }

  async updateTransaction(id: string, patch: Partial<Transaction>) {
    await this.local.updateTransaction(id, patch);
    await this.recordUpdated('transactions', id, (d) => d.transactions);
  }

  async deleteTransaction(id: string) {
    await this.local.deleteTransaction(id);
    await this.record('transactions', { kind: 'delete', id });
  }

  async addCategory(cat: Category) {
    await this.local.addCategory(cat);
    await this.record('categories', { kind: 'upsert', entities: [cat] });
  }

  async updateCategory(id: string, patch: Partial<Category>) {
    await this.local.updateCategory(id, patch);
    await this.recordUpdated('categories', id, (d) => d.categories);
  }

  async deleteCategory(id: string) {
    await this.local.deleteCategory(id);
    await this.record('categories', { kind: 'delete', id });
  }

  async addGoal(goal: Goal) {
    await this.local.addGoal(goal);
    await this.record('goals', { kind: 'upsert', entities: [goal] });
  }

  async updateGoal(id: string, patch: Partial<Goal>) {
    await this.local.updateGoal(id, patch);
    await this.recordUpdated('goals', id, (d) => d.goals);
  }

  async deleteGoal(id: string) {
    await this.local.deleteGoal(id);
    await this.record('goals', { kind: 'delete', id });
  }

  /** Upserts carry the whole entity, so after a patch re-read the merged result from local storage. */
  private async recordUpdated(
    table: SyncTable,
    id: string,
    pick: (d: Awaited<ReturnType<LocalAdapter['hydrate']>>) => (SyncEntity & { id: string })[],
  ) {
    const entity = pick(await this.local.hydrate()).find((e) => e.id === id);
    if (entity) await this.record(table, { kind: 'upsert', entities: [entity] });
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
      } catch {
        // offline or transient failure — the next poll retries
      }
      if (!stopped) timer = setTimeout(poll, POLL_INTERVAL_MS);
    };

    const appState = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') poll();
      else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    });
    const unsubscribeNet = NetInfo.addEventListener((state) => {
      if (state.isConnected) poll();
    });

    poll();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      appState.remove();
      unsubscribeNet();
    };
  }
}
