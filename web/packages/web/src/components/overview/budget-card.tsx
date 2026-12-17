import { computeRolloverCarryCents, computeUsage, effectiveBudgetCents, formatCentsDisplay, paleColor, Palette, type BudgetWindow } from '@budget/shared';
import { useMemo, useState } from 'react';
import { CategoryIcon } from '../category-icon';
import { useAppTheme } from '../../contexts/theme-context';
import { useCategories } from '../../contexts/categories-context';
import { useTransactions } from '../../contexts/transactions-context';
import type { BudgetCardView } from '../../hooks/use-budget-card-view';
import { Card } from '../ui/card';

const TOGGLE_LABELS: Record<BudgetWindow, string> = { week: 'Week', month: 'Month' };

const VISIBLE_ROWS = 4;
const ROW_HEIGHT = 74; // icon/name row + progress bar + meta text (primary + secondary + tertiary lines)
const ROW_GAP = 16;

const VISIBLE_BOTTLES = 3;
const BOTTLE_WIDTH = 120;
const BOTTLE_GAP = 16;
const BOTTLE_ROW_HEIGHT = 264; // inner bottle + gaps + icon + name/meta text (primary + secondary + tertiary lines), plus a little slack for line-height rounding

export function BudgetCard({
  onOpenEditor,
  view,
  style,
}: {
  onOpenEditor: () => void;
  view: BudgetCardView;
  style?: React.CSSProperties;
}) {
  const { categories } = useCategories();
  const { transactions } = useTransactions();
  const { scheme } = useAppTheme();
  const [window, setWindow] = useState<BudgetWindow>('week');

  const items = useMemo(() => {
    // Closest-to-full first, so the budgets that need attention are at the top. Rolled-over
    // money from earlier weeks/months is added to the limit; funds don't have periodic budgets.
    return categories
      .filter((c) => !c.isGoal && !c.isFund)
      .map((cat) => {
        const carryCents = computeRolloverCarryCents(transactions, cat, window);
        const budget = effectiveBudgetCents(cat, window) + carryCents;
        if (budget <= 0) return null;
        const usage = computeUsage(transactions, cat.id, window);
        return { cat, budget, carryCents, ...usage, fraction: usage.actualCents / budget };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.fraction - a.fraction || a.cat.name.localeCompare(b.cat.name));
  }, [categories, transactions, window]);

  return (
    <Card className="app-slide-up" style={{ display: 'flex', flexDirection: 'column', ...style }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <div style={{ flex: 1, fontWeight: 700, color: scheme.text, fontSize: 15 }}>Budget</div>
        <div style={{ display: 'flex', backgroundColor: scheme.toggleTrack, borderRadius: 'var(--radius-pill)', padding: 2 }}>
          {(Object.keys(TOGGLE_LABELS) as BudgetWindow[]).map((w) => {
            const active = window === w;
            return (
              <button
                key={w}
                onClick={() => setWindow(w)}
                className="app-pressable"
                style={{
                  padding: '6px 12px',
                  borderRadius: 'var(--radius-pill)',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: active ? 700 : 500,
                  backgroundColor: active ? scheme.surface : 'transparent',
                  color: active ? scheme.text : scheme.textMuted,
                  boxShadow: active ? `0 0 0 1px ${scheme.border}, var(--shadow-sm)` : 'none',
                }}
              >
                {TOGGLE_LABELS[w]}
              </button>
            );
          })}
        </div>
        <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}>
          <button
            onClick={onOpenEditor}
            className="app-pressable"
            style={{ background: 'none', border: 'none', color: scheme.lineChart, fontSize: 15, fontWeight: 600, cursor: 'pointer', padding: '2px 4px' }}
          >
            Edit
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '20px 0' }}>
          <span style={{ color: scheme.textMuted, fontSize: 13, textAlign: 'center' }}>
            Tap Edit to choose how much you want to spend per category
          </span>
        </div>
      ) : view === 'bar' ? (
        <>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: ROW_GAP,
              maxHeight: VISIBLE_ROWS * ROW_HEIGHT + (VISIBLE_ROWS - 1) * ROW_GAP,
              overflowY: items.length > VISIBLE_ROWS ? 'auto' : 'visible',
              paddingRight: items.length > VISIBLE_ROWS ? 4 : 0,
            }}
          >
            {items.map((item) => (
              <BudgetRow key={item.cat.id} {...item} />
            ))}
          </div>
          <BudgetLegend scheme={scheme} />
        </>
      ) : (
        <>
          <div
            style={{
              // A separate scroll-clipping wrapper around the grid, rather than putting
              // maxHeight/overflow on the grid itself: the grid's row track heights are
              // whatever its tallest bottle in that row needs (not a fixed BOTTLE_ROW_HEIGHT),
              // so clipping the grid directly at that constant could land a few pixels short
              // and let the next row's bottles peek through above the fold. A fixed-height
              // outer box with its own bottom padding gives a clean, deterministic cutoff
              // right after the first row, with padding as a buffer against any mismatch.
              height: items.length > VISIBLE_BOTTLES ? BOTTLE_ROW_HEIGHT : undefined,
              overflowX: 'hidden',
              overflowY: items.length > VISIBLE_BOTTLES ? 'auto' : 'visible',
            }}
          >
            <div
              style={{
                display: 'grid',
                // minmax(0, Npx) rather than a bare Npx: a bare fixed track can still get
                // compressed by an ancestor's own min-width:auto squeeze (e.g. a flex/grid
                // parent that's narrower than 3 full-width columns), which visually shrank
                // every bottle and forced a horizontal scrollbar instead of just wrapping to
                // additional rows. minmax's explicit 0 floor stops that from happening.
                gridTemplateColumns: `repeat(${VISIBLE_BOTTLES}, minmax(0, ${BOTTLE_WIDTH}px))`,
                justifyContent: 'center',
                gap: BOTTLE_GAP,
                paddingBottom: items.length > VISIBLE_BOTTLES ? BOTTLE_GAP : 0,
              }}
            >
              {items.map((item) => (
                <Bottle key={item.cat.id} {...item} />
              ))}
            </div>
          </div>
          <BudgetLegend scheme={scheme} />
        </>
      )}
    </Card>
  );
}

function BudgetLegend({ scheme }: { scheme: { text: string; textMuted: string; border: string; surface: string } }) {
  return (
    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 16, paddingTop: 14, borderTop: `1px solid ${scheme.border}` }}>
      <LegendItem
        swatch={<div style={{ width: 16, height: 10, borderRadius: 3, backgroundColor: scheme.text }} />}
        label="Spent"
        scheme={scheme}
      />
      <LegendItem
        swatch={
          <div
            style={{
              width: 16,
              height: 10,
              borderRadius: 3,
              backgroundImage: `repeating-linear-gradient(45deg, ${scheme.text} 0, ${scheme.text} 2px, transparent 2px, transparent 5px)`,
              opacity: 0.6,
            }}
          />
        }
        label="Planned"
        scheme={scheme}
      />
      <LegendItem
        swatch={<div style={{ width: 16, height: 10, borderRadius: 3, backgroundColor: scheme.surface, border: `1.5px solid ${scheme.border}` }} />}
        label="Unused"
        scheme={scheme}
      />
    </div>
  );
}

function LegendItem({ swatch, label, scheme }: { swatch: React.ReactNode; label: string; scheme: { textMuted: string } }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      {swatch}
      <span style={{ fontSize: 11, color: scheme.textMuted }}>{label}</span>
    </div>
  );
}

type BudgetStatus = {
  /** The "$actual/$budget" out-of-total readout — always shown, over budget or not, so the
   * two numbers that make up every other line here are visible up front instead of implied. */
  primary: string;
  primaryColor: 'spent' | 'warning' | 'muted';
  /** How much over (or projected to go over) budget, on its own line right under `primary` —
   * kept separate instead of crammed into one sentence with the out-of-total readout. */
  secondary: string | null;
  /** The planned (not-yet-spent) amount, shown only when relevant. */
  tertiary: string | null;
};

function budgetStatus(budget: number, actualCents: number, plannedCents: number): BudgetStatus {
  const overBudget = actualCents > budget;
  const projectedOver = actualCents + plannedCents > budget && !overBudget;
  const outOfTotal = `${formatCentsDisplay(actualCents)} / ${formatCentsDisplay(budget)}`;

  if (overBudget) {
    return {
      primary: outOfTotal,
      primaryColor: 'spent',
      secondary: `Over by ${formatCentsDisplay(actualCents - budget)}`,
      tertiary: plannedCents > 0 ? `${formatCentsDisplay(plannedCents)} more planned` : null,
    };
  }
  if (projectedOver) {
    return {
      primary: outOfTotal,
      primaryColor: 'warning',
      secondary: `Will go over by ${formatCentsDisplay(actualCents + plannedCents - budget)}`,
      tertiary: `${formatCentsDisplay(plannedCents)} planned`,
    };
  }
  if (plannedCents > 0) {
    return {
      primary: outOfTotal,
      primaryColor: 'muted',
      secondary: null,
      tertiary: `${formatCentsDisplay(plannedCents)} planned`,
    };
  }
  return {
    primary: outOfTotal,
    primaryColor: 'muted',
    secondary: null,
    tertiary: null,
  };
}

function BudgetRow({
  cat,
  budget,
  carryCents = 0,
  actualCents,
  plannedCents,
}: {
  cat: { id: string; name: string; color: string; icon: string };
  budget: number;
  carryCents?: number;
  actualCents: number;
  plannedCents: number;
}) {
  const { scheme } = useAppTheme();
  const actualFraction = budget > 0 ? Math.min(1, actualCents / budget) : 0;
  const plannedFraction = budget > 0 ? Math.min(1 - actualFraction, plannedCents / budget) : 0;
  const overBudget = actualCents > budget;
  const status = budgetStatus(budget, actualCents, plannedCents);
  const statusColor = status.primaryColor === 'spent' ? Palette.spent : status.primaryColor === 'warning' ? Palette.warning : scheme.textMuted;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 24,
              height: 24,
              borderRadius: 8,
              backgroundColor: cat.color + '33',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: `inset 0 0 0 1px ${cat.color}55, var(--shadow-sm)`,
            }}
          >
            <CategoryIcon name={cat.icon} size={12} color={cat.color} />
          </div>
          <span style={{ fontWeight: 600, color: scheme.text, fontSize: 14 }}>{cat.name}</span>
        </div>
        <span style={{ fontSize: 13, color: overBudget ? Palette.spent : scheme.text, fontWeight: 600 }}>
          {formatCentsDisplay(actualCents)} / {formatCentsDisplay(budget)}
        </span>
      </div>
      <div style={{ position: 'relative', height: 10, borderRadius: 5, backgroundColor: scheme.surface, border: `1px solid ${scheme.border}`, overflow: 'hidden', boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.15)' }}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: `${actualFraction * 100}%`,
            backgroundColor: cat.color,
            transition: 'width var(--duration-slow) var(--ease-out)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: `${actualFraction * 100}%`,
            top: 0,
            bottom: 0,
            width: `${plannedFraction * 100}%`,
            backgroundImage: `repeating-linear-gradient(45deg, ${cat.color} 0, ${cat.color} 3px, ${paleColor(cat.color)} 3px, ${paleColor(cat.color)} 7px)`,
            transition: 'left var(--duration-slow) var(--ease-out), width var(--duration-slow) var(--ease-out)',
          }}
        />
      </div>
      {(status.secondary || status.tertiary || carryCents > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginTop: 4, gap: 1 }}>
          {status.secondary && (
            <span style={{ fontSize: 12, color: statusColor, fontWeight: 600, textAlign: 'right' }}>{status.secondary}</span>
          )}
          {status.tertiary && (
            <span style={{ fontSize: 11, color: scheme.textMuted, textAlign: 'right' }}>{status.tertiary}</span>
          )}
          {carryCents > 0 && (
            <span style={{ fontSize: 11, color: scheme.textMuted, textAlign: 'right' }}>
              includes {formatCentsDisplay(carryCents)} rolled over
            </span>
          )}
        </div>
      )}
    </div>
  );
}

const BOTTLE_INNER_WIDTH = 56;
const BOTTLE_INNER_HEIGHT = 140;

function Bottle({
  cat,
  budget,
  carryCents = 0,
  actualCents,
  plannedCents,
}: {
  cat: { id: string; name: string; color: string; icon: string };
  budget: number;
  carryCents?: number;
  actualCents: number;
  plannedCents: number;
}) {
  const { scheme } = useAppTheme();
  const actualFraction = budget > 0 ? Math.min(1, actualCents / budget) : 0;
  const plannedFraction = budget > 0 ? Math.min(1 - actualFraction, plannedCents / budget) : 0;
  const overBudget = actualCents > budget;
  const projectedOver = actualCents + plannedCents > budget && !overBudget;
  const status = budgetStatus(budget, actualCents, plannedCents);
  const statusColor = status.primaryColor === 'spent' ? Palette.spent : status.primaryColor === 'warning' ? Palette.warning : scheme.textMuted;

  // Solid red outline once actual spending alone has gone over; a dashed outline (in the
  // category's own color, since nothing's actually over yet) when planned-but-not-yet-spent
  // transactions would push it over if they land.
  const outlineStyle: React.CSSProperties = overBudget
    ? { border: `2px solid ${Palette.spent}` }
    : projectedOver
      ? { border: `2px dashed ${cat.color}` }
      : { border: `1px solid ${scheme.border}` };

  return (
    <div style={{ width: '100%', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <div
        title={`${formatCentsDisplay(actualCents)} / ${formatCentsDisplay(budget)}`}
        style={{
          position: 'relative',
          width: BOTTLE_INNER_WIDTH,
          height: BOTTLE_INNER_HEIGHT,
          borderRadius: 16,
          backgroundColor: scheme.surface,
          overflow: 'hidden',
          flexShrink: 0,
          boxSizing: 'border-box',
          boxShadow: 'var(--shadow-md), inset 0 2px 4px rgba(0,0,0,0.12)',
          ...outlineStyle,
        }}
      >
        {/* Fill rises from the bottom, mirroring the bar's left-to-right fill but rotated
            into a vertical "liquid level" read, per the bottle metaphor. */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: `${actualFraction * 100}%`,
            backgroundColor: cat.color,
            transition: 'height var(--duration-slow) var(--ease-out)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: `${actualFraction * 100}%`,
            height: `${plannedFraction * 100}%`,
            backgroundImage: `repeating-linear-gradient(45deg, ${cat.color} 0, ${cat.color} 3px, ${paleColor(cat.color)} 3px, ${paleColor(cat.color)} 7px)`,
            transition: 'bottom var(--duration-slow) var(--ease-out), height var(--duration-slow) var(--ease-out)',
          }}
        />
      </div>

      <div
        style={{
          width: 24,
          height: 24,
          borderRadius: 8,
          backgroundColor: cat.color + '33',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          boxShadow: `inset 0 0 0 1px ${cat.color}55, var(--shadow-sm)`,
        }}
      >
        <CategoryIcon name={cat.icon} size={12} color={cat.color} />
      </div>
      <div style={{ textAlign: 'center', width: '100%' }}>
        <div style={{ fontWeight: 600, color: scheme.text, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {cat.name}
        </div>
        <div style={{ fontSize: 11, color: statusColor, fontWeight: status.primaryColor === 'muted' ? 400 : 600, marginTop: 2 }}>
          {status.primary}
        </div>
        {status.secondary && (
          <div style={{ fontSize: 10, color: statusColor, fontWeight: 600, marginTop: 1 }}>{status.secondary}</div>
        )}
        {status.tertiary && (
          <div style={{ fontSize: 10, color: scheme.textMuted, marginTop: 1 }}>{status.tertiary}</div>
        )}
        {carryCents > 0 && (
          <div style={{ fontSize: 10, color: scheme.textMuted, marginTop: 1 }}>
            includes {formatCentsDisplay(carryCents)} rolled over
          </div>
        )}
      </div>
    </div>
  );
}
