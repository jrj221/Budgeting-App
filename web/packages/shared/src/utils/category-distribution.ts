import { Category, Transaction } from '../presenters/add-transaction-card.presenter';
import { Palette } from '../constants/colors';

const UNCATEGORIZED_KEY = "__uncategorized__";

export type CategoryDistributionFilter =
  | { kind: "week" }
  | { kind: "days30" }
  | { kind: "all" }
  | { kind: "month"; year: number; month: number };

export type CategoryDistributionEntry = {
  key: string;
  value: number;
  color: string;
  label: string;
};

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function matchesFilter(date: Date, filter: CategoryDistributionFilter, today: Date): boolean {
  if (filter.kind === "all") return true;
  if (filter.kind === "week") {
    const cutoff = new Date(today);
    cutoff.setDate(cutoff.getDate() - 7);
    return date.getTime() >= cutoff.getTime();
  }
  if (filter.kind === "days30") {
    const cutoff = new Date(today);
    cutoff.setDate(cutoff.getDate() - 30);
    return date.getTime() >= cutoff.getTime();
  }
  return date.getFullYear() === filter.year && date.getMonth() === filter.month;
}

/**
 * Buckets `spent` transactions by category for the overview screen's spending-by-category
 * pie chart. Extracted verbatim from app/(tabs)/overview.tsx so both the mobile and web
 * apps compute the same breakdown from the same data, including the retired-goal-category
 * and uncategorized fallbacks.
 */
export function buildCategoryDistribution(
  transactions: Transaction[],
  categories: Category[],
  filter: CategoryDistributionFilter,
  getRetiredMeta: (id: string | null | undefined) => { name: string; color: string } | null,
): CategoryDistributionEntry[] {
  const today = startOfDay(new Date());
  const todayEnd = new Date(today);
  todayEnd.setHours(23, 59, 59, 999);
  const cutoff = todayEnd.getTime();

  const buckets = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.mode !== "spent") continue;
    const d = new Date(tx.date);
    const ms = d.getTime();
    if (ms > cutoff) continue;
    if (!matchesFilter(d, filter, today)) continue;
    const key = tx.categoryId ?? UNCATEGORIZED_KEY;
    buckets.set(key, (buckets.get(key) ?? 0) + tx.amountCents);
  }

  const entries: CategoryDistributionEntry[] = [];
  for (const [key, value] of buckets) {
    if (value <= 0) continue;
    if (key === UNCATEGORIZED_KEY) {
      entries.push({ key, value, color: Palette.uncategorized, label: "Uncategorized" });
    } else {
      const cat = categories.find((c) => c.id === key);
      if (!cat) {
        const retired = getRetiredMeta(key);
        entries.push({
          key,
          value,
          color: retired?.color ?? Palette.uncategorized,
          label: retired?.name ?? "Removed category",
        });
      } else {
        entries.push({ key, value, color: cat.color, label: cat.name });
      }
    }
  }
  entries.sort((a, b) => b.value - a.value);
  return entries;
}

/**
 * Distinct (year, month) pairs that have at least one past `spent` transaction,
 * used to populate the pie chart's "specific month" filter options.
 */
export function listSpentMonths(transactions: Transaction[]): { year: number; month: number }[] {
  const today = startOfDay(new Date());
  const seen = new Set<string>();
  for (const tx of transactions) {
    if (tx.mode !== "spent") continue;
    const d = new Date(tx.date);
    if (d.getTime() > today.getTime()) continue;
    seen.add(`${d.getFullYear()}-${d.getMonth()}`);
  }
  return Array.from(seen)
    .map((k) => {
      const [y, m] = k.split("-").map(Number);
      return { year: y, month: m };
    })
    .sort((a, b) => b.year - a.year || b.month - a.month);
}
