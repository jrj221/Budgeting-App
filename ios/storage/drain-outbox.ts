import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteRow, upsertRows } from '@/lib/supabase';
import { loadStorageData } from './index';
import { STORAGE_KEYS } from './keys';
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
    const entries = await readOutbox();
    const done = new Set<string>();
    let allOk = true;
    for (const entry of entries) {
      try {
        await replay(entry);
        done.add(entry.id);
      } catch {
        allOk = false;
        break;
      }
    }
    if (done.size > 0) {
      const latest = await readOutbox();
      await writeOutbox(latest.filter((e) => !done.has(e.id)));
    }
    return allOk && (await readOutbox()).length === 0;
  } catch {
    return false;
  }
}

function replay(entry: OutboxEntry): Promise<void> {
  return entry.kind === 'upsert' ? upsertRows(entry.table, [entry.entity]) : deleteRow(entry.table, entry.entityId);
}

/**
 * First successful sync on a device: upload whatever is already on it (data from before sync
 * existed). Existing server rows win — this never overwrites another device's edits.
 */
async function pushLocalDataOnce(): Promise<void> {
  if ((await AsyncStorage.getItem(STORAGE_KEYS.INITIAL_PUSH_DONE)) === 'true') return;
  const data = await loadStorageData();
  await upsertRows('categories', data.categories, true);
  await upsertRows('goals', data.goals, true);
  await upsertRows('transactions', data.transactions, true);
  await AsyncStorage.setItem(STORAGE_KEYS.INITIAL_PUSH_DONE, 'true');
}
