// SOURCE OF TRUTH: web/packages/shared/src/utils/budget-calc.ts — port changes here manually.

import { Category, effectiveBudgetCents, Transaction } from '@/components/add-transaction-card.presenter';

export type BudgetWindow = 'week' | 'month';

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function getWindowRange(window: BudgetWindow, ref: Date): { start: Date; end: Date } {
  if (window === 'week') {
    const start = startOfDay(ref);
    start.setDate(start.getDate() - start.getDay()); // Sunday
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }
  const start = new Date(ref.getFullYear(), ref.getMonth(), 1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

export type BudgetUsage = { actualCents: number; plannedCents: number };

export function computeUsage(
  transactions: Transaction[],
  categoryId: string,
  window: BudgetWindow,
  ref: Date = new Date(),
): BudgetUsage {
  const { start, end } = getWindowRange(window, ref);
  const startMs = start.getTime();
  const endMs = end.getTime();
  const todayEndMs = endOfDay(ref).getTime();

  let actualCents = 0;
  let plannedCents = 0;

  for (const tx of transactions) {
    if (tx.mode !== 'spent') continue;
    if (tx.categoryId !== categoryId) continue;
    const ms = new Date(tx.date).getTime();
    if (ms < startMs || ms > endMs) continue;
    if (ms <= todayEndMs) actualCents += tx.amountCents;
    else plannedCents += tx.amountCents;
  }
  return { actualCents, plannedCents };
}

function nextWindowStart(window: BudgetWindow, start: Date): Date {
  if (window === 'week') {
    const d = new Date(start);
    d.setDate(d.getDate() + 7);
    return d;
  }
  return new Date(start.getFullYear(), start.getMonth() + 1, 1);
}

/**
 * How much unspent budget has rolled into the current week/month for a category with rollover
 * on. Each completed period since rollover was enabled adds (budget − spent) to the carry; the
 * carry never drops below 0 (overspending just uses up what was saved) and never exceeds the
 * optional max. Returns 0 when rollover is off or there is no budget.
 */
export function computeRolloverCarryCents(
  transactions: Transaction[],
  cat: Category,
  window: BudgetWindow,
  ref: Date = new Date(),
): number {
  if (!cat.rollover) return 0;
  const budget = effectiveBudgetCents(cat, window);
  if (budget <= 0) return 0;
  const currentStart = getWindowRange(window, ref).start;
  let cursor = getWindowRange(window, cat.rolloverStart ? new Date(cat.rolloverStart) : ref).start;
  if (cursor.getTime() >= currentStart.getTime()) return 0;

  const spent = transactions
    .filter((t) => t.mode === 'spent' && t.categoryId === cat.id)
    .map((t) => ({ ms: new Date(t.date).getTime(), cents: t.amountCents }));
  const max = cat.rolloverMaxCents != null && cat.rolloverMaxCents >= 0 ? cat.rolloverMaxCents : Infinity;

  let carry = 0;
  while (cursor.getTime() < currentStart.getTime()) {
    const next = nextWindowStart(window, cursor);
    const startMs = cursor.getTime();
    const endMs = next.getTime();
    let used = 0;
    for (const s of spent) if (s.ms >= startMs && s.ms < endMs) used += s.cents;
    carry = Math.min(max, Math.max(0, carry + budget - used));
    cursor = next;
  }
  return carry;
}

/** Remaining balance of a fund: money put in, plus earned, minus spent (as of end of today). */
export function computeFundBalanceCents(transactions: Transaction[], cat: Category, ref: Date = new Date()): number {
  const todayEndMs = endOfDay(ref).getTime();
  let balance = cat.fundDepositedCents ?? 0;
  for (const t of transactions) {
    if (t.categoryId !== cat.id) continue;
    if (new Date(t.date).getTime() > todayEndMs) continue;
    balance += t.mode === 'earned' ? t.amountCents : -t.amountCents;
  }
  return balance;
}
