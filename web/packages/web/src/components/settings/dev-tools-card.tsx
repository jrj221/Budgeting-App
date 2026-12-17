import { CategoryColorPalette, Palette, type Transaction } from '@budget/shared';
import { useState } from 'react';
import { useAppTheme } from '../../contexts/theme-context';
import { useCategories } from '../../contexts/categories-context';
import { useGoals } from '../../contexts/goals-context';
import { useTransactions } from '../../contexts/transactions-context';
import { Card } from '../ui/card';

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${Math.random().toString(36).slice(2, 6)}`;
}

type RecurringSpend = { title: string; cents: number; category: string; everyDays: number; jitterDays: number };

const RECURRING_SPENDS: RecurringSpend[] = [
  { title: 'Groceries', cents: 8500, category: 'Food', everyDays: 6, jitterDays: 2 },
  { title: 'Coffee', cents: 620, category: 'Food', everyDays: 3, jitterDays: 1 },
  { title: 'Lunch out', cents: 1450, category: 'Food', everyDays: 5, jitterDays: 2 },
  { title: 'Gas fill up', cents: 4300, category: 'Gas', everyDays: 9, jitterDays: 3 },
  { title: 'Rideshare', cents: 1800, category: 'Gas', everyDays: 14, jitterDays: 4 },
  { title: 'Movie night', cents: 2800, category: 'Fun', everyDays: 12, jitterDays: 4 },
  { title: 'Streaming subscription', cents: 1599, category: 'Bills', everyDays: 30, jitterDays: 1 },
  { title: 'Gym membership', cents: 4500, category: 'Bills', everyDays: 30, jitterDays: 1 },
  { title: 'Electric bill', cents: 11000, category: 'Bills', everyDays: 30, jitterDays: 3 },
  { title: 'Internet bill', cents: 7000, category: 'Bills', everyDays: 30, jitterDays: 3 },
  { title: 'Concert / event', cents: 6500, category: 'Fun', everyDays: 21, jitterDays: 6 },
  { title: 'New clothes', cents: 5200, category: 'Fun', everyDays: 18, jitterDays: 6 },
];

type RecurringIncome = { title: string; cents: number; everyDays: number; jitterDays: number };

const RECURRING_INCOME: RecurringIncome[] = [
  { title: 'Paycheck', cents: 220000, everyDays: 14, jitterDays: 0 },
  { title: 'Freelance work', cents: 45000, everyDays: 25, jitterDays: 8 },
];

const SAMPLE_GOALS: {
  name: string;
  icon: string;
  colorIndex: number;
  targetCents: number;
  weeklyContributionCents: number;
  weeksTarget: number;
  contributionsOverPastWeeks: number;
  withdrawalEveryNContributions: number;
}[] = [
  { name: 'New laptop', icon: 'laptop', colorIndex: 3, targetCents: 150000, weeklyContributionCents: 5000, weeksTarget: 12, contributionsOverPastWeeks: 8, withdrawalEveryNContributions: 0 },
  { name: 'Vacation fund', icon: 'plane', colorIndex: 5, targetCents: 300000, weeklyContributionCents: 7500, weeksTarget: 20, contributionsOverPastWeeks: 12, withdrawalEveryNContributions: 5 },
  { name: 'Emergency fund', icon: 'piggy-bank', colorIndex: 4, targetCents: 500000, weeklyContributionCents: 10000, weeksTarget: 26, contributionsOverPastWeeks: 16, withdrawalEveryNContributions: 0 },
];

// Kept well under a year: at these recurrence intervals, 3 years of history pushed the
// seeded transaction JSON blob past localStorage's per-origin quota (~5-10MB depending on
// browser), and saveStorageData's write failed silently — in-memory state still looked
// correct until the next reload or a sign-up migration re-read from disk and found the data
// missing. A shorter window still exercises months of history without risking that.
const PAST_DAYS = 270;
const FUTURE_DAYS = 45;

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

const BUDGETS: { category: string; weeklyCents: number }[] = [
  { category: 'Food', weeklyCents: 12000 },
  { category: 'Gas', weeklyCents: 5000 },
  { category: 'Fun', weeklyCents: 6000 },
  { category: 'Bills', weeklyCents: 15000 },
];

const EXTRA_CATEGORIES: { name: string; icon: string }[] = [
  { name: 'Rent', icon: 'home' },
  { name: 'Insurance', icon: 'shield' },
  { name: 'Health', icon: 'heart' },
  { name: 'Pets', icon: 'paw' },
  { name: 'Subscriptions', icon: 'repeat' },
  { name: 'Travel', icon: 'plane' },
  { name: 'Education', icon: 'book' },
  { name: 'Kids', icon: 'baby' },
  { name: 'Gifts', icon: 'gift' },
  { name: 'Home goods', icon: 'couch' },
  { name: 'Electronics', icon: 'laptop' },
  { name: 'Personal care', icon: 'spa' },
  { name: 'Charity', icon: 'hand-holding-heart' },
  { name: 'Taxes', icon: 'file-invoice-dollar' },
  { name: 'Parking', icon: 'square-parking' },
  { name: 'Coffee shops', icon: 'mug-hot' },
];

export function DevToolsCard() {
  const { scheme } = useAppTheme();
  const { categories, addCategory, setCategoryBudget } = useCategories();
  const { addTransactions } = useTransactions();
  const { addGoal } = useGoals();
  const [status, setStatus] = useState<string | null>(null);

  const seedSampleData = () => {
    const rand = mulberry32(42);
    const byName = new Map(categories.map((c) => [c.name, c]));
    const ensureCategory = (name: string, color: string, icon: string) => {
      const existing = byName.get(name);
      if (existing) return existing;
      const created = addCategory(name, color, false, icon);
      if (created) byName.set(name, created);
      return created;
    };

    ensureCategory('Food', CategoryColorPalette[0], 'utensils');
    ensureCategory('Gas', CategoryColorPalette[1], 'gas-pump');
    ensureCategory('Fun', CategoryColorPalette[6], 'gamepad');
    ensureCategory('Bills', CategoryColorPalette[5], 'bolt');
    EXTRA_CATEGORIES.forEach((extra, i) => {
      ensureCategory(extra.name, CategoryColorPalette[i % CategoryColorPalette.length], extra.icon);
    });

    for (const b of BUDGETS) {
      const cat = byName.get(b.category);
      if (cat) setCategoryBudget(cat.id, b.weeklyCents, null);
    }

    const now = new Date();
    const dateAtDayOffset = (offset: number) => {
      const d = new Date(now);
      d.setDate(d.getDate() + offset);
      d.setHours(9 + Math.floor(rand() * 10), Math.floor(rand() * 60), 0, 0);
      return d.toISOString();
    };

    const txs: Transaction[] = [];

    // Recurring spends/income across a long past window and a shorter future window,
    // with randomized jitter so dates spread naturally across many months. Each pattern
    // shares one seriesId across all its occurrences — without this they're just repeated
    // one-off transactions that never trigger the "part of a repeating series" UI (no repeat
    // badge in History, no series info/delete options in the edit sheet) even though they
    // look recurring.
    for (const spend of RECURRING_SPENDS) {
      const cat = byName.get(spend.category);
      const seriesId = generateId('series');
      for (let dayOffset = -PAST_DAYS; dayOffset <= FUTURE_DAYS; dayOffset += spend.everyDays) {
        const jitter = Math.round((rand() - 0.5) * 2 * spend.jitterDays);
        const amountJitter = 1 + (rand() - 0.5) * 0.3;
        txs.push({
          id: generateId('tx'),
          seriesId,
          mode: 'spent',
          amountCents: Math.max(100, Math.round(spend.cents * amountJitter)),
          title: spend.title,
          date: dateAtDayOffset(dayOffset + jitter),
          categoryId: cat?.id ?? null,
        });
      }
    }

    for (const income of RECURRING_INCOME) {
      const seriesId = generateId('series');
      for (let dayOffset = -PAST_DAYS; dayOffset <= FUTURE_DAYS; dayOffset += income.everyDays) {
        const jitter = Math.round((rand() - 0.5) * 2 * income.jitterDays);
        txs.push({
          id: generateId('tx'),
          seriesId,
          mode: 'earned',
          amountCents: income.cents,
          title: income.title,
          date: dateAtDayOffset(dayOffset + jitter),
          categoryId: null,
        });
      }
    }

    addTransactions(txs);

    // Create goals, then seed a real history of contribution/withdrawal transactions
    // against each goal's own category (mirrors what contributeToGoal/withdrawFromGoal do).
    const goalTxs: Transaction[] = [];
    let goalsCreated = 0;
    for (const g of SAMPLE_GOALS) {
      const created = addGoal(
        {
          name: g.name,
          color: CategoryColorPalette[g.colorIndex],
          icon: g.icon,
          targetCents: g.targetCents,
          mode: 'fromWeeks',
          weeklyContributionCents: g.weeklyContributionCents,
          weeksTarget: g.weeksTarget,
        },
        dateAtDayOffset(-g.contributionsOverPastWeeks * 7),
      );
      if (!created) continue;
      goalsCreated += 1;

      let contributionCount = 0;
      for (let week = g.contributionsOverPastWeeks; week >= 1; week--) {
        const dayOffset = -week * 7 + Math.round((rand() - 0.5) * 2);
        const amountJitter = 1 + (rand() - 0.5) * 0.4;
        contributionCount += 1;
        goalTxs.push({
          id: generateId('tx'),
          seriesId: null,
          mode: 'spent',
          amountCents: Math.max(500, Math.round(g.weeklyContributionCents * amountJitter)),
          title: `Save toward ${created.name}`,
          date: dateAtDayOffset(dayOffset),
          categoryId: created.categoryId,
        });

        if (g.withdrawalEveryNContributions > 0 && contributionCount % g.withdrawalEveryNContributions === 0) {
          goalTxs.push({
            id: generateId('tx'),
            seriesId: null,
            mode: 'earned',
            amountCents: Math.round(g.weeklyContributionCents * 1.5),
            title: `Withdraw from ${created.name}`,
            date: dateAtDayOffset(dayOffset + 1),
            categoryId: created.categoryId,
          });
        }
      }
    }
    addTransactions(goalTxs);

    const total = txs.length + goalTxs.length;
    setStatus(
      `Seeded ${total} transactions across ~${Math.round((PAST_DAYS + FUTURE_DAYS) / 30)} months, ${goalsCreated} goals, and ${categories.length + EXTRA_CATEGORIES.length} categories.`,
    );
  };

  return (
    <Card padding="lg" className="app-slide-up">
      <div style={{ fontWeight: 700, color: scheme.text, fontSize: 15 }}>Developer tools</div>
      <div style={{ color: scheme.textMuted, fontSize: 12, marginTop: 2, marginBottom: 14 }}>Seed a large sample dataset for testing layouts</div>
      <button
        onClick={seedSampleData}
        className="app-pressable"
        style={{
          padding: '10px 16px',
          borderRadius: 'var(--radius-md)',
          border: `1px solid ${scheme.border}`,
          backgroundColor: scheme.surface,
          color: scheme.text,
          fontWeight: 600,
          fontSize: 13,
          cursor: 'pointer',
        }}
      >
        Seed sample data
      </button>
      {status && <div style={{ marginTop: 10, fontSize: 12, color: Palette.earned }}>{status}</div>}
    </Card>
  );
}
