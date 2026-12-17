import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Transaction } from '../../components/add-transaction-card.presenter';
import { drainOutbox } from '../../storage/drain-outbox';
import { readOutbox } from '../../storage/outbox';
import { SyncAdapter } from '../../storage/sync-adapter';

const mockUpsert = jest.fn();
const mockDelete = jest.fn();
jest.mock('../../lib/supabase', () => ({
  upsertRows: (...args: unknown[]) => mockUpsert(...args),
  deleteRow: (...args: unknown[]) => mockDelete(...args),
  fetchSnapshot: jest.fn(),
}));

const tx = (id: string): Transaction => ({
  id, seriesId: null, mode: 'spent', amountCents: 500, title: id, date: '2026-01-01T00:00:00.000Z', categoryId: null,
});

beforeEach(async () => {
  jest.clearAllMocks();
  mockUpsert.mockResolvedValue(undefined);
  mockDelete.mockResolvedValue(undefined);
  await AsyncStorage.clear();
  await AsyncStorage.setItem('budget:initial-push-done', 'true');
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
    expect(await readOutbox()).toHaveLength(4);

    mockUpsert.mockResolvedValue(undefined);
    expect(await drainOutbox()).toBe(true);
    expect(await readOutbox()).toHaveLength(0);
    expect(mockUpsert.mock.calls.slice(-3).map((c) => (c[1] as Transaction[])[0].title)).toEqual(['a', 'renamed', 'b']);
    expect(mockDelete).toHaveBeenCalledWith('transactions', 'a');
  });
});
