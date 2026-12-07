// SOURCE OF TRUTH: web-apps/Budget/packages/web/src/components/settings/dev-tools-card.tsx —
// this is a deliberate byte-for-byte-where-possible port of web's dev-tools seed generator
// (same mulberry32 seed, same data tables, same RNG call order) so sample data can be compared
// side by side between the two apps. Absolute calendar dates will only line up if both are
// generated on the same day; ids/seriesIds are never comparable (both apps use real
// Math.random()/Date.now() for those, matching web's own non-determinism there).

import { Transaction } from '@/components/add-transaction-card.presenter';
import { CategoryColorPalette } from '@/constants/colors';

export type SampleBudget = {
  categoryId: string;
  weeklyCents: number | null;
  monthlyOverrideCents: number | null;
};

export const SAMPLE_CATEGORY_BUDGETS: SampleBudget[] = [
  { categoryId: 'food', weeklyCents: 12000, monthlyOverrideCents: null },
  { categoryId: 'gas', weeklyCents: 5000, monthlyOverrideCents: null },
  { categoryId: 'fun', weeklyCents: 6000, monthlyOverrideCents: null },
  { categoryId: 'bills', weeklyCents: 15000, monthlyOverrideCents: null },
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// mulberry32 — identical implementation/seed (42) to web's dev-tools-card.tsx, so the sequence
// of jitter/hour/minute draws is identical given the same call order.
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PAST_DAYS = 270;
const FUTURE_DAYS = 45;

type RecurringSpend = { title: string; cents: number; category: string; everyDays: number; jitterDays: number };
type RecurringIncome = { title: string; cents: number; everyDays: number; jitterDays: number };

const RECURRING_SPENDS: RecurringSpend[] = [
  { title: 'Groceries', cents: 8500, category: 'food', everyDays: 6, jitterDays: 2 },
  { title: 'Coffee', cents: 620, category: 'food', everyDays: 3, jitterDays: 1 },
  { title: 'Lunch out', cents: 1450, category: 'food', everyDays: 5, jitterDays: 2 },
  { title: 'Gas fill up', cents: 4300, category: 'gas', everyDays: 9, jitterDays: 3 },
  { title: 'Rideshare', cents: 1800, category: 'gas', everyDays: 14, jitterDays: 4 },
  { title: 'Movie night', cents: 2800, category: 'fun', everyDays: 12, jitterDays: 4 },
  { title: 'Streaming subscription', cents: 1599, category: 'bills', everyDays: 30, jitterDays: 1 },
  { title: 'Gym membership', cents: 4500, category: 'bills', everyDays: 30, jitterDays: 1 },
  { title: 'Electric bill', cents: 11000, category: 'bills', everyDays: 30, jitterDays: 3 },
  { title: 'Internet bill', cents: 7000, category: 'bills', everyDays: 30, jitterDays: 3 },
  { title: 'Concert / event', cents: 6500, category: 'fun', everyDays: 21, jitterDays: 6 },
  { title: 'New clothes', cents: 5200, category: 'fun', everyDays: 18, jitterDays: 6 },
];

const RECURRING_INCOME: RecurringIncome[] = [
  { title: 'Paycheck', cents: 220000, everyDays: 14, jitterDays: 0 },
  { title: 'Freelance work', cents: 45000, everyDays: 25, jitterDays: 8 },
];

export type SampleExtraCategory = { name: string; color: string; icon: string };

// Icon substitutions vs. web (this app's FontAwesome5 Free build lacks a few of web's names):
// "shield" -> "shield-alt", "square-parking" -> "parking", "repeat" -> "sync-alt".
const EXTRA_CATEGORY_DEFS: { name: string; icon: string }[] = [
  { name: 'Rent', icon: 'home' },
  { name: 'Insurance', icon: 'shield-alt' },
  { name: 'Health', icon: 'heart' },
  { name: 'Pets', icon: 'paw' },
  { name: 'Subscriptions', icon: 'sync-alt' },
  { name: 'Travel', icon: 'plane' },
  { name: 'Education', icon: 'book' },
  { name: 'Kids', icon: 'baby' },
  { name: 'Gifts', icon: 'gift' },
  { name: 'Home goods', icon: 'couch' },
  { name: 'Electronics', icon: 'laptop' },
  { name: 'Personal care', icon: 'spa' },
  { name: 'Charity', icon: 'hand-holding-heart' },
  { name: 'Taxes', icon: 'file-invoice-dollar' },
  { name: 'Parking', icon: 'parking' },
  { name: 'Coffee shops', icon: 'mug-hot' },
];

export const SAMPLE_EXTRA_CATEGORIES: SampleExtraCategory[] = EXTRA_CATEGORY_DEFS.map((c, i) => ({
  ...c,
  color: CategoryColorPalette[i % CategoryColorPalette.length],
}));

export type SampleGoalDef = {
  name: string;
  icon: string;
  colorIndex: number;
  targetCents: number;
  weeklyContributionCents: number;
  weeksTarget: number;
  contributionsOverPastWeeks: number;
  withdrawalEveryNContributions: number;
};

export const SAMPLE_GOALS: SampleGoalDef[] = [
  {
    name: 'New laptop',
    icon: 'laptop',
    colorIndex: 3,
    targetCents: 150000,
    weeklyContributionCents: 5000,
    weeksTarget: 12,
    contributionsOverPastWeeks: 8,
    withdrawalEveryNContributions: 0,
  },
  {
    name: 'Vacation fund',
    icon: 'plane',
    colorIndex: 5,
    targetCents: 300000,
    weeklyContributionCents: 7500,
    weeksTarget: 20,
    contributionsOverPastWeeks: 12,
    withdrawalEveryNContributions: 5,
  },
  {
    name: 'Emergency fund',
    icon: 'piggy-bank',
    colorIndex: 4,
    targetCents: 500000,
    weeklyContributionCents: 10000,
    weeksTarget: 26,
    contributionsOverPastWeeks: 16,
    withdrawalEveryNContributions: 0,
  },
];

/**
 * Generates the recurring spend/income transactions, using the same seeded RNG (seed 42) and
 * call order as web's dev-tools seed generator: for each recurring spend/income definition (in
 * table order), for each occurrence from -270 to +45 days (inclusive), draw jitter then the
 * occurrence's time-of-day — so re-seeding produces the same relative amounts/day-jitter/time
 * as web, though absolute calendar dates depend on "now" and local timezone at generation time.
 */
export function generateSampleTransactions(categoryIdByName: Record<string, string | null>): Transaction[] {
  const now = new Date();
  const rand = mulberry32(42);
  const out: Transaction[] = [];

  const dateAtDayOffset = (offset: number): string => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    d.setHours(9 + Math.floor(rand() * 10), Math.floor(rand() * 60), 0, 0);
    return d.toISOString();
  };

  for (const spend of RECURRING_SPENDS) {
    const seriesId = makeId('series');
    for (let dayOffset = -PAST_DAYS; dayOffset <= FUTURE_DAYS; dayOffset += spend.everyDays) {
      const jitter = Math.round((rand() - 0.5) * 2 * spend.jitterDays);
      const amountJitter = 1 + (rand() - 0.5) * 0.3;
      out.push({
        id: makeId('tx-sample'),
        seriesId,
        mode: 'spent',
        amountCents: Math.max(100, Math.round(spend.cents * amountJitter)),
        title: spend.title,
        date: dateAtDayOffset(dayOffset + jitter),
        categoryId: categoryIdByName[spend.category] ?? null,
      });
    }
  }

  for (const income of RECURRING_INCOME) {
    const seriesId = makeId('series');
    for (let dayOffset = -PAST_DAYS; dayOffset <= FUTURE_DAYS; dayOffset += income.everyDays) {
      const jitter = Math.round((rand() - 0.5) * 2 * income.jitterDays);
      out.push({
        id: makeId('tx-sample'),
        seriesId,
        mode: 'earned',
        amountCents: income.cents,
        title: income.title,
        date: dateAtDayOffset(dayOffset + jitter),
        categoryId: null,
      });
    }
  }

  return out;
}

export type SampleGoalResult = {
  def: SampleGoalDef;
  createdAtIso: string;
  transactions: Transaction[];
};

/**
 * Builds each sample goal's backdated creation date + contribution/withdrawal history, using a
 * fresh seed-42 RNG continuing where generateSampleTransactions's own independent RNG instance
 * would have been (each generator owns its own mulberry32(42) instance, matching web's single
 * shared `rand` — call this once per goal, in SAMPLE_GOALS order, reusing one shared rand
 * instance across all three, to match web's draw order exactly).
 */
export function generateSampleGoalHistory(
  rand: () => number,
  goal: { id: string; name: string; categoryId: string },
  def: SampleGoalDef,
  now: Date = new Date(),
): Transaction[] {
  const dateAtDayOffset = (offset: number): string => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    d.setHours(9 + Math.floor(rand() * 10), Math.floor(rand() * 60), 0, 0);
    return d.toISOString();
  };

  const out: Transaction[] = [];
  let contributionCount = 0;
  for (let week = def.contributionsOverPastWeeks; week >= 1; week--) {
    const dayOffset = -week * 7 + Math.round((rand() - 0.5) * 2);
    const amountJitter = 1 + (rand() - 0.5) * 0.4;
    contributionCount += 1;
    out.push({
      id: makeId('tx-sample'),
      seriesId: null,
      mode: 'spent',
      amountCents: Math.max(500, Math.round(def.weeklyContributionCents * amountJitter)),
      title: `Save toward ${goal.name}`,
      date: dateAtDayOffset(dayOffset),
      categoryId: goal.categoryId,
    });

    if (def.withdrawalEveryNContributions > 0 && contributionCount % def.withdrawalEveryNContributions === 0) {
      out.push({
        id: makeId('tx-sample'),
        seriesId: null,
        mode: 'earned',
        amountCents: Math.round(def.weeklyContributionCents * 1.5),
        title: `Withdraw from ${goal.name}`,
        date: dateAtDayOffset(dayOffset + 1),
        categoryId: goal.categoryId,
      });
    }
  }
  return out;
}

/** Shared RNG + "now" for driving generateSampleGoalHistory once per SAMPLE_GOALS entry, in order. */
export function createSampleSeedContext() {
  return { rand: mulberry32(42), now: new Date() };
}

/** `dateAtDayOffset(-def.contributionsOverPastWeeks * 7)`-equivalent backdated goal creation date. */
export function sampleGoalCreatedAt(rand: () => number, def: SampleGoalDef, now: Date): string {
  const d = new Date(now);
  d.setDate(d.getDate() - def.contributionsOverPastWeeks * 7);
  d.setHours(9 + Math.floor(rand() * 10), Math.floor(rand() * 60), 0, 0);
  return d.toISOString();
}
