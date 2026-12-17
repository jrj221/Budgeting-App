import type { Transaction } from '@budget/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { drainOutbox } from './drain-outbox';
import { readOutbox } from './outbox';
import { SyncAdapter } from './sync-adapter';

const { mockUpsert, mockDelete } = vi.hoisted(() => ({ mockUpsert: vi.fn(), mockDelete: vi.fn() }));
vi.mock('../lib/supabase', () => ({
  upsertRows: mockUpsert,
  deleteRow: mockDelete,
  fetchSnapshot: vi.fn(),
}));

const tx = (id: string): Transaction => ({
  id,
  seriesId: null,
  mode: 'spent',
  amountCents: 500,
  title: id,
  date: '2026-01-01T00:00:00.000Z',
  categoryId: null,
});

beforeEach(() => {
  vi.clearAllMocks();
  mockUpsert.mockResolvedValue(undefined);
  mockDelete.mockResolvedValue(undefined);
  window.localStorage.setItem('budget-web:initial-push-done', 'true');
});

describe('SyncAdapter offline-first behavior', () => {
  it('keeps writes locally and queued while offline, then uploads them in order once online', async () => {
    mockUpsert.mockRejectedValue(new Error('offline'));
    const adapter = new SyncAdapter();

    await adapter.addTransactions([tx('a')]);
    await adapter.updateTransaction('a', { title: 'renamed' });
    await adapter.deleteTransaction('a');
    await adapter.addTransactions([tx('b')]);
    await drainOutbox();

    expect((await adapter.hydrate()).transactions.map((t) => t.id)).toEqual(['b']);
    expect(readOutbox()).toHaveLength(4);

    mockUpsert.mockResolvedValue(undefined);
    expect(await drainOutbox()).toBe(true);
    expect(readOutbox()).toHaveLength(0);
    expect(mockUpsert.mock.calls.slice(-3).map((c) => (c[1] as Transaction[])[0].title)).toEqual(['a', 'renamed', 'b']);
    expect(mockDelete).toHaveBeenCalledWith('transactions', 'a');
  });
});
