import { buildFutureCashflow } from '../utils/cashflow';
import type { Transaction } from '../presenters/add-transaction-card.presenter';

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

describe('buildFutureCashflow', () => {
  it('returns empty points with zero range when there are no future transactions', () => {
    const past = makeTx({ date: new Date(2020, 0, 1).toISOString() });
    const result = buildFutureCashflow([past]);
    expect(result.points).toHaveLength(0);
    expect(result.yMin).toBe(0);
    expect(result.yMax).toBe(0);
  });

  it('starts the running total at 0 on today', () => {
    const future = new Date();
    future.setDate(future.getDate() + 5);
    const tx = makeTx({ mode: 'earned', amountCents: 500, date: future.toISOString() });
    const result = buildFutureCashflow([tx]);
    expect(result.points[0].y).toBe(0);
  });

  it('earned adds, spent subtracts from the running total', () => {
    const d1 = new Date();
    d1.setDate(d1.getDate() + 1);
    const d2 = new Date();
    d2.setDate(d2.getDate() + 2);
    const txs = [
      makeTx({ id: 'a', mode: 'earned', amountCents: 1000, date: d1.toISOString() }),
      makeTx({ id: 'b', mode: 'spent', amountCents: 300, date: d2.toISOString() }),
    ];
    const result = buildFutureCashflow(txs);
    // points[0] = today (0), points[1] = after earned (+1000), points[2] = after spent (700)
    expect(result.points[1].y).toBe(1000);
    expect(result.points[2].y).toBe(700);
  });

  it('ignores strictly past transactions', () => {
    const past = new Date();
    past.setDate(past.getDate() - 1);
    const result = buildFutureCashflow([makeTx({ date: past.toISOString() })]);
    expect(result.points).toHaveLength(0);
  });

  it('tracks yMin/yMax across the walk', () => {
    const d1 = new Date();
    d1.setDate(d1.getDate() + 1);
    const d2 = new Date();
    d2.setDate(d2.getDate() + 2);
    const txs = [
      makeTx({ id: 'a', mode: 'spent', amountCents: 500, date: d1.toISOString() }),
      makeTx({ id: 'b', mode: 'earned', amountCents: 2000, date: d2.toISOString() }),
    ];
    const result = buildFutureCashflow(txs);
    expect(result.yMin).toBe(-500);
    expect(result.yMax).toBe(1500);
  });
});

describe('buildFutureCashflow with a starting balance', () => {
  it('starts the running total at the given balance', () => {
    const future = new Date();
    future.setDate(future.getDate() + 5);
    const result = buildFutureCashflow([makeTx({ date: future.toISOString(), amountCents: 2500 })], 10000);
    expect(result.points[0].y).toBe(10000);
    expect(result.points[1].y).toBe(7500);
    expect(result.yMax).toBe(10000);
    expect(result.yMin).toBe(7500);
  });
});
