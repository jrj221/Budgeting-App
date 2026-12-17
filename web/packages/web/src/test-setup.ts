// The app talks to window.localStorage directly; tests run in plain Node, so give it a tiny
// in-memory stand-in (wiped before every test).
import { beforeEach } from 'vitest';

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, String(value));
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  clear() {
    this.map.clear();
  }
}

const storage = new MemoryStorage();
(globalThis as unknown as { window: unknown }).window = { localStorage: storage };
(globalThis as unknown as { document: unknown }).document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };

beforeEach(() => storage.clear());
