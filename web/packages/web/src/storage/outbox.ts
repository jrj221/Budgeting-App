import { STORAGE_KEYS } from './keys';
import type { OutboxEntry } from './outbox-types';

export function readOutbox(): OutboxEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.OUTBOX);
    return raw ? (JSON.parse(raw) as OutboxEntry[]) : [];
  } catch {
    return [];
  }
}

export function writeOutbox(entries: OutboxEntry[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.OUTBOX, JSON.stringify(entries));
  } catch {
    // best-effort
  }
}

export function enqueue(entry: OutboxEntry): void {
  writeOutbox([...readOutbox(), entry]);
}
