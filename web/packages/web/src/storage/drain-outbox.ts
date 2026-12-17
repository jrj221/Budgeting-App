import { deleteRow, upsertRows } from '../lib/supabase';
import { STORAGE_KEYS } from './keys';
import { loadStorageData } from './local-storage';
import { readOutbox, writeOutbox } from './outbox';
import type { OutboxEntry } from './outbox-types';

let draining: Promise<boolean> | null = null;

/**
 * Replays queued writes in order, stopping at the first failure (offline, 5xx, ...) and leaving
 * it plus everything after it queued. Resolves true when the outbox is fully empty afterwards.
 * Concurrent callers share one in-flight drain.
 */
export function drainOutbox(): Promise<boolean> {
  if (!draining) {
    draining = run().finally(() => {
      draining = null;
    });
  }
  return draining;
}

async function run(): Promise<boolean> {
  try {
    await pushLocalDataOnce();
    // Entries enqueued while we replay must survive: re-read and trim by id rather than overwrite.
    const entries = readOutbox();
    const done = new Set<string>();
    let allOk = true;
    for (const entry of entries) {
      try {
        await replay(entry);
        done.add(entry.id);
      } catch (err) {
        console.warn('Sync: replaying queued write failed', entry.table, entry.kind, err);
        allOk = false;
        break;
      }
    }
    if (done.size > 0) {
      writeOutbox(readOutbox().filter((e) => !done.has(e.id)));
    }
    return allOk && readOutbox().length === 0;
  } catch (err) {
    console.warn('Sync: initial push failed', err);
    return false;
  }
}

function replay(entry: OutboxEntry): Promise<void> {
  return entry.kind === 'upsert' ? upsertRows(entry.table, [entry.entity]) : deleteRow(entry.table, entry.entityId);
}

/**
 * First successful sync in a browser: upload whatever is already stored locally (data from before
 * sync existed). Existing server rows win — this never overwrites another device's edits.
 */
async function pushLocalDataOnce(): Promise<void> {
  if (window.localStorage.getItem(STORAGE_KEYS.INITIAL_PUSH_DONE) === 'true') return;
  const data = loadStorageData();
  await upsertRows('categories', data.categories, true);
  await upsertRows('goals', data.goals, true);
  await upsertRows('transactions', data.transactions, true);
  window.localStorage.setItem(STORAGE_KEYS.INITIAL_PUSH_DONE, 'true');
}
