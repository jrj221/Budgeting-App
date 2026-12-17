import { Transaction } from '../presenters/add-transaction-card.presenter';

export type LinePoint = { x: number; y: number };

export type CashflowData = {
  points: LinePoint[];
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
};

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Running-total walk over future-dated transactions, for the overview screen's
 * projected-balance chart. Extracted verbatim from app/(tabs)/overview.tsx so
 * both the mobile and web apps compute the same projection from the same data.
 * `startCents` is the balance the projection starts from (today's displayed balance).
 */
export function buildFutureCashflow(transactions: Transaction[], startCents = 0): CashflowData {
  const today = startOfDay(new Date());
  const todayMs = today.getTime();

  const future = transactions
    .filter((t) => new Date(t.date).getTime() > todayMs)
    .map((t) => ({
      date: new Date(t.date),
      cents: t.amountCents,
      mode: t.mode,
      id: t.id,
    }))
    .sort((a, b) => {
      const dt = a.date.getTime() - b.date.getTime();
      if (dt !== 0) return dt;
      if (a.mode !== b.mode) return a.mode === "earned" ? -1 : 1;
      return a.id.localeCompare(b.id);
    });

  if (future.length === 0) {
    return { points: [], xMin: todayMs, xMax: todayMs, yMin: 0, yMax: 0 };
  }

  const points: LinePoint[] = [{ x: todayMs, y: startCents }];
  let running = startCents;
  let yMin = startCents;
  let yMax = startCents;

  for (const tx of future) {
    running += tx.mode === "earned" ? tx.cents : -tx.cents;
    points.push({ x: tx.date.getTime(), y: running });
    if (running < yMin) yMin = running;
    if (running > yMax) yMax = running;
  }

  return {
    points,
    xMin: todayMs,
    xMax: future[future.length - 1].date.getTime(),
    yMin,
    yMax,
  };
}
