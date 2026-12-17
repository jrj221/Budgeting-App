import { buildCategoryDistribution, listSpentMonths } from '../utils/category-distribution';
import type { Category, Transaction } from '../presenters/add-transaction-card.presenter';

function makeTx(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'tx1',
    seriesId: null,
    mode: 'spent',
    amountCents: 1000,
    title: 'Test',
    date: new Date().toISOString(),
    categoryId: 'food',
    ...overrides,
  };
}

const food: Category = {
  id: 'food',
  name: 'Food',
  color: '#ef4444',
  icon: 'utensils',
  weeklyBudgetCents: null,
  monthlyOverrideCents: null,
  isGoal: false,
};

const noRetired = () => null;

describe('buildCategoryDistribution', () => {
  it('buckets spending by category', () => {
    const txs = [
      makeTx({ id: 'a', amountCents: 500 }),
      makeTx({ id: 'b', amountCents: 300 }),
    ];
    const result = buildCategoryDistribution(txs, [food], { kind: 'all' }, noRetired);
    expect(result).toEqual([{ key: 'food', value: 800, color: '#ef4444', label: 'Food' }]);
  });

  it('ignores earned transactions', () => {
    const txs = [makeTx({ mode: 'earned' })];
    const result = buildCategoryDistribution(txs, [food], { kind: 'all' }, noRetired);
    expect(result).toHaveLength(0);
  });

  it('ignores future-dated transactions', () => {
    const future = new Date();
    future.setDate(future.getDate() + 5);
    const txs = [makeTx({ date: future.toISOString() })];
    const result = buildCategoryDistribution(txs, [food], { kind: 'all' }, noRetired);
    expect(result).toHaveLength(0);
  });

  it('buckets uncategorized transactions separately', () => {
    const txs = [makeTx({ categoryId: null })];
    const result = buildCategoryDistribution(txs, [food], { kind: 'all' }, noRetired);
    expect(result).toEqual([{ key: '__uncategorized__', value: 1000, color: '#9aa0a6', label: 'Uncategorized' }]);
  });

  it('falls back to retired-goal metadata when the category no longer exists', () => {
    const txs = [makeTx({ categoryId: 'gone' })];
    const getRetired = (id: string | null | undefined) =>
      id === 'gone' ? { name: 'Old Goal', color: '#123456' } : null;
    const result = buildCategoryDistribution(txs, [], { kind: 'all' }, getRetired);
    expect(result).toEqual([{ key: 'gone', value: 1000, color: '#123456', label: 'Old Goal' }]);
  });

  it('falls back to "Removed category" when neither the category nor retired metadata exist', () => {
    const txs = [makeTx({ categoryId: 'gone' })];
    const result = buildCategoryDistribution(txs, [], { kind: 'all' }, noRetired);
    expect(result).toEqual([{ key: 'gone', value: 1000, color: '#9aa0a6', label: 'Removed category' }]);
  });

  it('filters to the past week', () => {
    const old = new Date();
    old.setDate(old.getDate() - 10);
    const txs = [makeTx({ date: old.toISOString() })];
    const result = buildCategoryDistribution(txs, [food], { kind: 'week' }, noRetired);
    expect(result).toHaveLength(0);
  });

  it('filters to a specific month', () => {
    const inMonth = makeTx({ date: new Date(2024, 2, 15).toISOString() });
    const outOfMonth = makeTx({ id: 'b', date: new Date(2024, 3, 15).toISOString() });
    const result = buildCategoryDistribution(
      [inMonth, outOfMonth],
      [food],
      { kind: 'month', year: 2024, month: 2 },
      noRetired,
    );
    expect(result).toEqual([{ key: 'food', value: 1000, color: '#ef4444', label: 'Food' }]);
  });

  it('sorts entries by value descending', () => {
    const txs = [
      makeTx({ id: 'a', categoryId: 'food', amountCents: 100 }),
      makeTx({ id: 'b', categoryId: 'gas', amountCents: 900 }),
    ];
    const gas: Category = { ...food, id: 'gas', name: 'Gas', color: '#f59e0b' };
    const result = buildCategoryDistribution(txs, [food, gas], { kind: 'all' }, noRetired);
    expect(result.map((r) => r.key)).toEqual(['gas', 'food']);
  });
});

describe('listSpentMonths', () => {
  it('returns distinct past months with spending, newest first', () => {
    const txs = [
      makeTx({ date: new Date(2024, 0, 5).toISOString() }),
      makeTx({ date: new Date(2024, 0, 20).toISOString() }),
      makeTx({ date: new Date(2023, 11, 1).toISOString() }),
    ];
    const result = listSpentMonths(txs);
    expect(result).toEqual([
      { year: 2024, month: 0 },
      { year: 2023, month: 11 },
    ]);
  });

  it('ignores earned transactions', () => {
    const txs = [makeTx({ mode: 'earned', date: new Date(2024, 0, 5).toISOString() })];
    expect(listSpentMonths(txs)).toHaveLength(0);
  });

  it('ignores future-dated transactions', () => {
    const future = new Date();
    future.setFullYear(future.getFullYear() + 1);
    const txs = [makeTx({ date: future.toISOString() })];
    expect(listSpentMonths(txs)).toHaveLength(0);
  });
});
