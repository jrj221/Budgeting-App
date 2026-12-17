import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from './keys';
import type { OutboxEntry } from './outbox-types';

export async function readOutbox(): Promise<OutboxEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.OUTBOX);
    return raw ? (JSON.parse(raw) as OutboxEntry[]) : [];
  } catch {
    return [];
  }
}

export async function writeOutbox(entries: OutboxEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.OUTBOX, JSON.stringify(entries));
  } catch {
    // best-effort
  }
}

export async function enqueue(entry: OutboxEntry): Promise<void> {
  const entries = await readOutbox();
  await writeOutbox([...entries, entry]);
}
