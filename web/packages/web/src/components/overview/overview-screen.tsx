import {
  buildCategoryDistribution,
  buildFutureCashflow,
  formatCentsDisplay,
  listSpentMonths,
  paleColor,
  Palette,
} from '@budget/shared';
import { useMemo, useRef, useState } from 'react';
import { IoPencil } from 'react-icons/io5';
import { useAppTheme } from '../../contexts/theme-context';
import { useCategories } from '../../contexts/categories-context';
import { useGoals } from '../../contexts/goals-context';
import { useTransactions } from '../../contexts/transactions-context';
import { ProjectedBalanceChart } from '../charts/projected-balance-chart';
import { SpendingPieChart } from '../charts/spending-pie-chart';
import { Card } from '../ui/card';
import { Dropdown, type DropdownOption } from '../ui/dropdown';
import { BudgetCard } from './budget-card';
import { BudgetEditorSheet } from './budget-editor-sheet';
import { FundsCard } from './funds-card';
import { FundsEditorSheet } from './funds-editor-sheet';
import { useBalanceOffset } from '../../hooks/use-balance-offset';
import { useBudgetCardView } from '../../hooks/use-budget-card-view';

type PieFilter =
  | { kind: 'week' }
  | { kind: 'days30' }
  | { kind: 'all' }
  | { kind: 'month'; year: number; month: number };

type RangeFilter = { kind: 'days'; days: number } | { kind: 'all' };

const RANGE_OPTIONS: { id: string; label: string; value: RangeFilter }[] = [
  { id: 'days14', label: 'Next 2 weeks', value: { kind: 'days', days: 14 } },
  { id: 'days30', label: 'Next 30 days', value: { kind: 'days', days: 30 } },
  { id: 'days90', label: 'Next 3 months', value: { kind: 'days', days: 90 } },
  { id: 'all', label: 'All upcoming', value: { kind: 'all' } },
];

function rangeFilterId(f: RangeFilter): string {
  return f.kind === 'all' ? 'all' : `days${f.days}`;
}

export function OverviewScreen() {
  const { transactions } = useTransactions();
  const { categories } = useCategories();
  const { getRetiredGoalCategoryMeta } = useGoals();
  const { scheme } = useAppTheme();

  const [pieFilter, setPieFilter] = useState<PieFilter>({ kind: 'days30' });
  const [rangeFilter, setRangeFilter] = useState<RangeFilter>({ kind: 'days', days: 30 });
  const [budgetEditorOpen, setBudgetEditorOpen] = useState(false);
  const [fundsEditorOpen, setFundsEditorOpen] = useState(false);
  const [balanceOffset, setBalanceOffset] = useBalanceOffset();
  const [editingBalance, setEditingBalance] = useState(false);
  const [balanceDraft, setBalanceDraft] = useState('');
  const cancelBalanceEdit = useRef(false);
  const [hoveredSliceKey, setHoveredSliceKey] = useState<string | null>(null);
  const [budgetCardView, setBudgetCardView] = useBudgetCardView();

  const balanceCents = useMemo(() => {
    let total = 0;
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);
    for (const tx of transactions) {
      if (new Date(tx.date).getTime() > todayEnd.getTime()) continue;
      total += tx.mode === 'earned' ? tx.amountCents : -tx.amountCents;
    }
    return total;
  }, [transactions]);

  // A fund is just a category with a fixed amount to spend: it never changes the balance by itself.
  // Spending logged under a fund comes off both the fund and the balance like any other transaction.
  const displayBalanceCents = balanceCents + balanceOffset;

  const startEditingBalance = () => {
    setBalanceDraft((displayBalanceCents / 100).toFixed(2));
    setEditingBalance(true);
  };

  const commitBalance = () => {
    setEditingBalance(false);
    if (cancelBalanceEdit.current) {
      cancelBalanceEdit.current = false;
      return;
    }
    const typed = parseFloat(balanceDraft.replace(/[^0-9.\-]/g, ''));
    if (!Number.isFinite(typed)) return;
    // Store the difference from what the transactions add up to, so later transactions still
    // move the balance as usual.
    setBalanceOffset(Math.round(typed * 100) - balanceCents);
  };

  const fullLineData = useMemo(() => buildFutureCashflow(transactions, displayBalanceCents), [transactions, displayBalanceCents]);
  const lineData = useMemo(() => {
    if (rangeFilter.kind === 'all') return fullLineData;
    const cutoff = Date.now() + rangeFilter.days * 24 * 60 * 60 * 1000;
    const points = fullLineData.points.filter((p) => p.x <= cutoff);
    if (points.length === 0) return { ...fullLineData, points };
    const yMin = Math.min(...points.map((p) => p.y));
    const yMax = Math.max(...points.map((p) => p.y));
    return { points, xMin: fullLineData.xMin, xMax: Math.min(fullLineData.xMax, cutoff), yMin, yMax };
  }, [fullLineData, rangeFilter]);
  const pieData = useMemo(
    () => buildCategoryDistribution(transactions, categories, pieFilter, getRetiredGoalCategoryMeta),
    [transactions, categories, pieFilter, getRetiredGoalCategoryMeta],
  );
  const availableMonths = useMemo(() => listSpentMonths(transactions), [transactions]);
  const totalSpent = pieData.reduce((acc, s) => acc + s.value, 0);
  const hoveredSlice = hoveredSliceKey ? pieData.find((s) => s.key === hoveredSliceKey) ?? null : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 24, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 30, fontWeight: 700, margin: '0 0 6px' }}>Home</h1>
          <p style={{ color: scheme.textMuted, margin: 0, fontSize: 14 }}>Where your money goes — past and projected.</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 13, color: scheme.textMuted, marginBottom: 4 }}>Current balance</div>
          {editingBalance ? (
            <input
              autoFocus
              value={balanceDraft}
              onChange={(e) => setBalanceDraft(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              onBlur={commitBalance}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
                else if (e.key === 'Escape') {
                  cancelBalanceEdit.current = true;
                  e.currentTarget.blur();
                }
              }}
              inputMode="decimal"
              aria-label="Current balance"
              style={{
                width: 220,
                fontSize: 34,
                fontWeight: 700,
                letterSpacing: -0.5,
                textAlign: 'right',
                color: scheme.text,
                background: 'none',
                border: 'none',
                borderBottom: `2px solid ${scheme.lineChart}`,
                outline: 'none',
                padding: 0,
                fontFamily: 'inherit',
              }}
            />
          ) : (
            <button
              onClick={startEditingBalance}
              title="Click to set your actual balance"
              className="app-pressable"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: 0,
                fontFamily: 'inherit',
              }}
            >
              <span style={{ fontSize: 34, fontWeight: 700, letterSpacing: -0.5, color: displayBalanceCents < 0 ? Palette.negative : scheme.text }}>
                {displayBalanceCents < 0 ? `-${formatCentsDisplay(Math.abs(displayBalanceCents))}` : formatCentsDisplay(displayBalanceCents)}
              </span>
              <IoPencil size={16} color={scheme.textMuted} />
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <Card className="app-slide-up" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
            <div>
              <div style={{ fontWeight: 700, color: scheme.text, fontSize: 15 }}>Projected balance</div>
              <div style={{ fontSize: 12, color: scheme.textMuted, marginTop: 2 }}>
                Your balance plus scheduled earnings and expenses.
              </div>
            </div>
            <RangePicker value={rangeFilter} onChange={setRangeFilter} />
          </div>
          {lineData.points.length > 1 ? (
            <ProjectedBalanceChart data={lineData} lineColor={scheme.lineChart} mutedColor={scheme.textMuted} />
          ) : (
            <EmptyChartState scheme={scheme} text="Schedule future transactions to see a projection." />
          )}
        </Card>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(360px, 1fr) minmax(420px, 1.4fr)', gap: 20, alignItems: 'stretch' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <BudgetCard onOpenEditor={() => setBudgetEditorOpen(true)} view={budgetCardView} />
            <FundsCard onOpenEditor={() => setFundsEditorOpen(true)} />
          </div>

          <Card className="app-slide-up" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
            <div>
              <div style={{ fontWeight: 700, color: scheme.text, fontSize: 15 }}>Spending by category</div>
              <div style={{ fontSize: 12, color: scheme.textMuted, marginTop: 2 }}>Past expenses, grouped.</div>
            </div>
            <PieFilterSelect
              value={pieFilter}
              onChange={(f) => {
                setPieFilter(f);
                setHoveredSliceKey(null);
              }}
              months={availableMonths}
            />
          </div>

          {pieData.length > 0 ? (
            <div style={{ display: 'flex', gap: 36, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flexShrink: 0, width: 220, height: 220 }}>
                <SpendingPieChart
                  data={pieData}
                  filterKey={filterId(pieFilter)}
                  hoveredKey={hoveredSliceKey}
                  onHoverSlice={setHoveredSliceKey}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    textAlign: 'center',
                    pointerEvents: 'none',
                    maxWidth: 100,
                  }}
                >
                  <div style={{ fontSize: 12, color: scheme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {hoveredSlice ? hoveredSlice.label : 'Total'}
                  </div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: hoveredSlice ? hoveredSlice.color : scheme.text }}>
                    {formatCentsDisplay(hoveredSlice ? hoveredSlice.value : totalSpent)}
                  </div>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10, flex: 1, minWidth: 280 }}>
                {pieData.map((slice) => {
                  const isHovered = hoveredSliceKey === slice.key;
                  return (
                    <div
                      key={slice.key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        borderRadius: 'var(--radius-sm)',
                        padding: '4px 6px',
                        marginLeft: -6,
                        backgroundColor: isHovered ? paleColor(slice.color, 0.8) : 'transparent',
                        transition: 'background-color 120ms ease-out',
                      }}
                    >
                      <span style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: slice.color, flexShrink: 0 }} />
                      <span style={{ flex: 1, fontSize: 13, color: isHovered ? slice.color : scheme.text, fontWeight: isHovered ? 700 : 400 }}>{slice.label}</span>
                      <span style={{ fontSize: 13, color: isHovered ? slice.color : scheme.text, fontWeight: 600 }}>{formatCentsDisplay(slice.value)}</span>
                      <span style={{ fontSize: 12, color: scheme.textMuted, width: 40, textAlign: 'right' }}>
                        {((slice.value / totalSpent) * 100).toFixed(0)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <EmptyChartState scheme={scheme} text={`No expenses ${filterEmptyHint(pieFilter)}.`} />
          )}
          </Card>
        </div>
      </div>

      <FundsEditorSheet visible={fundsEditorOpen} onClose={() => setFundsEditorOpen(false)} />

      <BudgetEditorSheet
        visible={budgetEditorOpen}
        onClose={() => setBudgetEditorOpen(false)}
        view={budgetCardView}
        onViewChange={setBudgetCardView}
      />
    </div>
  );
}

function EmptyChartState({ scheme, text }: { scheme: { textMuted: string }; text: string }) {
  return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 0', textAlign: 'center' }}>
      <span style={{ color: scheme.textMuted, fontSize: 13 }}>{text}</span>
    </div>
  );
}

function PieFilterSelect({
  value,
  onChange,
  months,
}: {
  value: PieFilter;
  onChange: (f: PieFilter) => void;
  months: { year: number; month: number }[];
}) {
  const currentId = filterId(value);

  const options: DropdownOption<string>[] = [
    { value: 'week', label: 'Past week' },
    { value: 'days30', label: 'Past 30 days' },
    { value: 'all', label: 'All time' },
    ...months.map((m) => ({
      value: `month-${m.year}-${m.month}`,
      label: new Date(m.year, m.month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
    })),
  ];

  return (
    <Dropdown
      value={currentId}
      options={options}
      onChange={(id) => {
        if (id === 'week' || id === 'days30' || id === 'all') {
          onChange({ kind: id });
        } else {
          const [, y, m] = id.split('-');
          onChange({ kind: 'month', year: Number(y), month: Number(m) });
        }
      }}
      minWidth={180}
    />
  );
}

function RangePicker({ value, onChange }: { value: RangeFilter; onChange: (f: RangeFilter) => void }) {
  const options: DropdownOption<string>[] = RANGE_OPTIONS.map((o) => ({ value: o.id, label: o.label }));

  return (
    <Dropdown
      value={rangeFilterId(value)}
      options={options}
      onChange={(id) => {
        const opt = RANGE_OPTIONS.find((o) => o.id === id);
        if (opt) onChange(opt.value);
      }}
      minWidth={160}
    />
  );
}

function filterId(f: PieFilter): string {
  if (f.kind === 'month') return `month-${f.year}-${f.month}`;
  return f.kind;
}

function filterEmptyHint(f: PieFilter): string {
  if (f.kind === 'week') return 'in the past week';
  if (f.kind === 'days30') return 'in the past 30 days';
  if (f.kind === 'month') {
    return `in ${new Date(f.year, f.month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}`;
  }
  return 'recorded yet';
}
