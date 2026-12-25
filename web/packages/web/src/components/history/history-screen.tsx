import { formatCentsDisplay, Palette, type Transaction } from '@budget/shared';
import { useMemo, useState } from 'react';
import { useAppTheme } from '../../contexts/theme-context';
import { useCategories } from '../../contexts/categories-context';
import { useGoals } from '../../contexts/goals-context';
import { useTransactions } from '../../contexts/transactions-context';
import { CategoryIcon } from '../category-icon';
import { Card } from '../ui/card';
import { Checkbox } from '../ui/checkbox';
import { useDialog } from '../ui/confirm-dialog';
import { DatePicker } from '../ui/date-picker';
import { EditTransactionSheet } from './edit-transaction-sheet';

type TabKey = 'past' | 'upcoming';
type SortMode = 'time' | 'category' | 'costLowHigh' | 'costHighLow' | 'name';

const TAB_LABELS: Record<TabKey, string> = { past: 'Past', upcoming: 'Upcoming' };
const SORT_LABELS: Record<SortMode, string> = {
  time: 'Time',
  category: 'Category',
  costLowHigh: 'Cost (low to high)',
  costHighLow: 'Cost (high to low)',
  name: 'Name',
};
const SORT_ORDER: SortMode[] = ['time', 'category', 'costLowHigh', 'costHighLow', 'name'];

export function HistoryScreen() {
  const { transactions } = useTransactions();
  const { categories } = useCategories();
  const { scheme } = useAppTheme();
  const [tab, setTab] = useState<TabKey>('past');
  const [sortMode, setSortMode] = useState<SortMode>('time');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<string> | null>(null);
  const [dateStart, setDateStart] = useState<Date | null>(null);
  const [dateEnd, setDateEnd] = useState<Date | null>(null);

  const editing = editingId ? transactions.find((t) => t.id === editingId) ?? null : null;

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      if (searchQuery.trim() && !tx.title.toLowerCase().includes(searchQuery.trim().toLowerCase())) return false;
      if (selectedCategoryIds && selectedCategoryIds.size > 0) {
        if (!tx.categoryId || !selectedCategoryIds.has(tx.categoryId)) return false;
      }
      const txDate = new Date(tx.date);
      if (dateStart && txDate < startOfDay(dateStart)) return false;
      if (dateEnd && txDate > endOfDay(dateEnd)) return false;
      return true;
    });
  }, [transactions, searchQuery, selectedCategoryIds, dateStart, dateEnd]);

  const { upcoming, past } = useMemo(() => splitByDate(filtered), [filtered]);
  const byTimeVisible = tab === 'upcoming' ? upcoming : past;

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const hasActiveFilters = searchQuery.trim().length > 0 || (selectedCategoryIds && selectedCategoryIds.size > 0) || dateStart || dateEnd;
  // Each selected category counts on its own; a search or a date range (from and/or to) counts as one.
  const activeFilterCount =
    (searchQuery.trim() ? 1 : 0) + (selectedCategoryIds ? selectedCategoryIds.size : 0) + (dateStart || dateEnd ? 1 : 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: 'calc(100vh - 36px)', marginBottom: -64, gap: 20 }}>
      <div style={{ flexShrink: 0 }}>
        <h1 style={{ fontSize: 30, fontWeight: 700, margin: '0 0 6px' }}>History</h1>
        <p style={{ color: scheme.textMuted, margin: 0, fontSize: 14 }}>Past activity and what&apos;s planned next.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '340px minmax(0, 720px)', gap: 20, alignItems: 'start', flex: 1, minHeight: 0 }}>
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 16, paddingRight: 2, minHeight: 0 }}>
          <Card className="app-slide-up" style={{ flexShrink: 0 }}>
            <div style={{ fontWeight: 700, color: scheme.text, fontSize: 14, marginBottom: 12 }}>Sort by</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {SORT_ORDER.map((key) => {
                const active = sortMode === key;
                return (
                  <button
                    key={key}
                    onClick={() => setSortMode(key)}
                    className="app-pressable"
                    style={{
                      textAlign: 'left',
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: 13,
                      fontWeight: active ? 700 : 500,
                      backgroundColor: active ? scheme.surface : 'transparent',
                      color: active ? scheme.text : scheme.textMuted,
                    }}
                  >
                    {SORT_LABELS[key]}
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="app-slide-up" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: scheme.text, fontSize: 14 }}>
                Filter
                {activeFilterCount > 0 && (
                  <span
                    aria-label={`${activeFilterCount} active filter${activeFilterCount === 1 ? '' : 's'}`}
                    style={{
                      minWidth: 22,
                      height: 22,
                      padding: '0 6px',
                      boxSizing: 'border-box',
                      borderRadius: 11,
                      backgroundColor: Palette.brand,
                      color: '#fff',
                      fontSize: 14,
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {activeFilterCount}
                  </span>
                )}
              </div>
              {hasActiveFilters && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategoryIds(null);
                    setDateStart(null);
                    setDateEnd(null);
                  }}
                  className="app-pressable"
                  style={{ background: 'none', border: 'none', color: scheme.textMuted, fontSize: 12, cursor: 'pointer', padding: 0 }}
                >
                  Clear
                </button>
              )}
            </div>

            <label style={{ display: 'block', fontSize: 12, color: scheme.textMuted, marginBottom: 6, flexShrink: 0 }}>Search title</label>
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. groceries"
              style={{
                width: '100%',
                padding: '8px 10px',
                fontSize: 13,
                borderRadius: 'var(--radius-sm)',
                border: `1px solid ${scheme.border}`,
                backgroundColor: scheme.surface,
                color: scheme.text,
                boxSizing: 'border-box',
                marginBottom: 16,
                flexShrink: 0,
              }}
            />

            <label style={{ display: 'block', fontSize: 12, color: scheme.textMuted, marginBottom: 6, flexShrink: 0 }}>Date range</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16, flexShrink: 0 }}>
              <DatePickerOrClear label="From" value={dateStart} onChange={setDateStart} scheme={scheme} />
              <DatePickerOrClear label="To" value={dateEnd} onChange={setDateEnd} scheme={scheme} />
            </div>

            <label style={{ display: 'block', fontSize: 12, color: scheme.textMuted, marginBottom: 6, flexShrink: 0 }}>Categories</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 10px', overflowY: 'auto', minHeight: 0 }}>
              {categories.map((cat) => {
                const checked = selectedCategoryIds?.has(cat.id) ?? false;
                return (
                  <div
                    key={cat.id}
                    onClick={() =>
                      setSelectedCategoryIds((prev) => {
                        const nextSet = new Set(prev ?? []);
                        if (!checked) nextSet.add(cat.id);
                        else nextSet.delete(cat.id);
                        return nextSet;
                      })
                    }
                    style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', minWidth: 0 }}
                  >
                    <Checkbox
                      checked={checked}
                      onChange={(next) => {
                        setSelectedCategoryIds((prev) => {
                          const nextSet = new Set(prev ?? []);
                          if (next) nextSet.add(cat.id);
                          else nextSet.delete(cat.id);
                          return nextSet;
                        });
                      }}
                    />
                    <CategoryIcon name={cat.icon} size={12} color={cat.color} />
                    <span style={{ fontSize: 13, color: scheme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cat.name}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <Card className="app-slide-up" style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, padding: 0, overflow: 'hidden' }}>
          {sortMode === 'time' && (
            <div style={{ display: 'flex', flexShrink: 0, padding: '16px 20px 0' }}>
              <div style={{ display: 'flex', flex: 1, backgroundColor: scheme.toggleTrack, borderRadius: 'var(--radius-md)', padding: 4, gap: 4 }}>
                {(Object.keys(TAB_LABELS) as TabKey[]).map((key) => {
                  const active = tab === key;
                  const count = key === 'upcoming' ? upcoming.length : past.length;
                  return (
                    <button
                      key={key}
                      onClick={() => setTab(key)}
                      className="app-pressable"
                      style={{
                        flex: 1,
                        padding: '10px 0',
                        borderRadius: 'var(--radius-sm)',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: 13,
                        fontWeight: active ? 700 : 500,
                        backgroundColor: active ? scheme.cardBackground : 'transparent',
                        color: active ? scheme.text : scheme.textMuted,
                        boxShadow: active ? 'var(--shadow-sm)' : 'none',
                      }}
                    >
                      {TAB_LABELS[key]} {count > 0 ? `(${count})` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 0 20px' }}>
            {sortMode === 'time' ? (
              byTimeVisible.length === 0 ? (
                <div style={{ padding: '0 20px' }}><EmptyState scheme={scheme} tab={tab} hasActiveFilters={!!hasActiveFilters} /></div>
              ) : (
                <TransactionGroupedList
                  transactions={byTimeVisible}
                  reverse={tab === 'past'}
                  onSelect={setEditingId}
                  collapsedGroups={collapsedGroups}
                  onToggleGroup={toggleGroup}
                />
              )
            ) : filtered.length === 0 ? (
              <div style={{ padding: '0 20px' }}><EmptyState scheme={scheme} tab={tab} hasActiveFilters={!!hasActiveFilters} /></div>
            ) : (
              <TransactionSortedList
                transactions={filtered}
                sortMode={sortMode}
                onSelect={setEditingId}
                collapsedGroups={collapsedGroups}
                onToggleGroup={toggleGroup}
              />
            )}
          </div>
        </Card>
      </div>

      <EditTransactionSheet visible={editing !== null} transaction={editing} onClose={() => setEditingId(null)} />
    </div>
  );
}

function EmptyState({ scheme, tab, hasActiveFilters }: { scheme: { text: string; textMuted: string }; tab: TabKey; hasActiveFilters: boolean }) {
  return (
    <Card padding="lg" style={{ textAlign: 'center', padding: 40 }} className="app-slide-up">
      <div style={{ fontWeight: 700, color: scheme.text, marginBottom: 8, fontSize: 16 }}>
        {hasActiveFilters ? 'No matching transactions' : tab === 'upcoming' ? 'No upcoming transactions' : 'No past transactions'}
      </div>
      <p style={{ color: scheme.textMuted, fontSize: 13, margin: 0 }}>
        {hasActiveFilters
          ? 'Try adjusting or clearing your filters.'
          : tab === 'upcoming'
            ? 'Schedule a recurring transaction to see future entries here.'
            : 'Add your first transaction to start building history.'}
      </p>
    </Card>
  );
}

function DatePickerOrClear({
  label,
  value,
  onChange,
  scheme,
}: {
  label: string;
  value: Date | null;
  onChange: (d: Date | null) => void;
  scheme: { border: string; surface: string; text: string; textMuted: string };
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ fontSize: 12, color: scheme.textMuted, width: 34, flexShrink: 0 }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
        <DatePicker value={value} onChange={onChange} style={{ width: '100%' }} placeholder="Any" />
        {value && (
          <button
            onClick={() => onChange(null)}
            className="app-pressable"
            style={{ background: 'none', border: 'none', color: scheme.textMuted, cursor: 'pointer', fontSize: 14, padding: 2, flexShrink: 0 }}
            aria-label={`Clear ${label} date`}
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}

function TransactionGroupedList({
  transactions,
  reverse,
  onSelect,
  collapsedGroups,
  onToggleGroup,
}: {
  transactions: Transaction[];
  reverse: boolean;
  onSelect: (id: string) => void;
  collapsedGroups: Set<string>;
  onToggleGroup: (key: string) => void;
}) {
  const groups = useMemo(() => groupByMonth(transactions, reverse), [transactions, reverse]);
  const { scheme } = useAppTheme();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {groups.map((group) => (
        <MonthGroupCard key={group.key} group={group} scheme={scheme} collapsed={collapsedGroups.has(group.key)} onToggle={() => onToggleGroup(group.key)} onSelect={onSelect} />
      ))}
    </div>
  );
}

function TransactionSortedList({
  transactions,
  sortMode,
  onSelect,
  collapsedGroups,
  onToggleGroup,
}: {
  transactions: Transaction[];
  sortMode: SortMode;
  onSelect: (id: string) => void;
  collapsedGroups: Set<string>;
  onToggleGroup: (key: string) => void;
}) {
  const { scheme } = useAppTheme();
  const { getCategory } = useCategories();
  const { getRetiredGoalCategoryMeta } = useGoals();

  const groups = useMemo(() => {
    if (sortMode === 'costLowHigh') {
      const sorted = transactions.slice().sort((a, b) => a.amountCents - b.amountCents);
      return [{ key: 'all-by-cost-asc', label: 'All transactions, lowest first', items: sorted }];
    }
    if (sortMode === 'costHighLow') {
      const sorted = transactions.slice().sort((a, b) => b.amountCents - a.amountCents);
      return [{ key: 'all-by-cost-desc', label: 'All transactions, highest first', items: sorted }];
    }
    if (sortMode === 'name') {
      const sorted = transactions.slice().sort((a, b) => a.title.localeCompare(b.title));
      return [{ key: 'all-by-name', label: 'All transactions, A to Z', items: sorted }];
    }
    // category
    const map = new Map<string, Transaction[]>();
    // A category id that resolves to nothing (and isn't a finished goal) joins one "Uncategorized" group.
    const keyFor = (categoryId: string | null) =>
      categoryId && (getCategory(categoryId) || getRetiredGoalCategoryMeta(categoryId)) ? categoryId : 'uncategorized';
    for (const tx of transactions) {
      const key = keyFor(tx.categoryId);
      const list = map.get(key);
      if (list) list.push(tx);
      else map.set(key, [tx]);
    }
    const entries = Array.from(map.entries()).map(([key, items]) => {
      const cat = key === 'uncategorized' ? null : getCategory(key);
      const retired = key === 'uncategorized' ? null : getRetiredGoalCategoryMeta(key);
      const name = cat?.name ?? retired?.name;
      return {
        key,
        label: name ? (cat?.isGoal || retired ? `${name} (Goal)` : name) : 'Uncategorized',
        items: items.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
      };
    });
    entries.sort((a, b) => a.label.localeCompare(b.label));
    return entries;
  }, [transactions, sortMode, getCategory, getRetiredGoalCategoryMeta]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {groups.map((group) => (
        <MonthGroupCard key={group.key} group={group} scheme={scheme} collapsed={collapsedGroups.has(group.key)} onToggle={() => onToggleGroup(group.key)} onSelect={onSelect} />
      ))}
    </div>
  );
}

function MonthGroupCard({
  group,
  scheme,
  collapsed,
  onToggle,
  onSelect,
}: {
  group: { key: string; label: string; items: Transaction[] };
  scheme: ReturnType<typeof useAppTheme>['scheme'];
  collapsed: boolean;
  onToggle: () => void;
  onSelect: (id: string) => void;
}) {
  const groupTotal = group.items.reduce((sum, tx) => sum + (tx.mode === 'spent' ? tx.amountCents : -tx.amountCents), 0);

  return (
    <div
      className="app-fade-in"
      style={{
        // scheme.surface instead of scheme.cardBackground: this list already sits inside
        // the History page's own outer Card (also cardBackground), so using the same
        // color made the grouped list look like a too-bright block against its container.
        backgroundColor: scheme.surface,
        // Runs edge to edge: only the top and bottom lines frame the group.
        borderTop: `1px solid ${scheme.textMuted}40`,
        borderBottom: `1px solid ${scheme.textMuted}40`,
        overflow: 'hidden',
      }}
    >
      <button
        onClick={onToggle}
        className="app-pressable"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          background: 'none',
          border: 'none',
          borderBottom: `1px solid ${collapsed ? 'transparent' : scheme.border}`,
          cursor: 'pointer',
          padding: '12px 20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              display: 'inline-block',
              transform: collapsed ? 'rotate(-90deg)' : 'rotate(0deg)',
              transition: 'transform 150ms ease-out',
              color: scheme.textMuted,
              fontSize: 10,
            }}
          >
            ▼
          </span>
          <span style={{ fontSize: 12, fontWeight: 700, color: scheme.textMuted, textTransform: 'uppercase', letterSpacing: 0.4 }}>
            {group.label}
          </span>
          <span style={{ fontSize: 12, color: scheme.textMuted }}>({group.items.length})</span>
        </div>
        <span style={{ fontSize: 12, fontWeight: 600, color: scheme.textMuted }}>
          {groupTotal >= 0 ? '-' : '+'}
          {formatCentsDisplay(Math.abs(groupTotal))}
        </span>
      </button>
      {!collapsed && (
        <div>
          {group.items.map((tx, index) => (
            <TransactionRow key={tx.id} tx={tx} isLast={index === group.items.length - 1} onPress={() => onSelect(tx.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

function TransactionRow({ tx, isLast, onPress }: { tx: Transaction; isLast: boolean; onPress: () => void }) {
  const { getCategory } = useCategories();
  const { isRetiredGoalCategory, getRetiredGoalCategoryMeta } = useGoals();
  const { transactions: allTransactions, deleteTransaction, deleteTransactionAndFuture, deleteEntireSeries } = useTransactions();
  const { scheme } = useAppTheme();
  const { confirm } = useDialog();

  const category = getCategory(tx.categoryId);
  const retiredMeta = getRetiredGoalCategoryMeta(tx.categoryId);
  const categoryName = category?.name ?? retiredMeta?.name ?? null;
  const sign = tx.mode === 'spent' ? '-' : '+';
  const isRetired = isRetiredGoalCategory(tx.categoryId);
  const isGoalReturn = !tx.categoryId && tx.mode === 'earned' && tx.title.startsWith('Returned from ');
  const isGoalTx = !!category?.isGoal || isRetired;
  const goalColor = category?.color ?? retiredMeta?.color;
  const isLocked = isRetired || isGoalReturn;
  const showGoalBadge = (isGoalTx && !!goalColor) || isGoalReturn;
  const badgeColor = goalColor ?? Palette.uncategorized;
  const badgeLabel = isGoalReturn ? 'Goal deleted' : tx.mode === 'spent' ? 'Contribution' : 'Withdrawal';

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (tx.seriesId) {
      const members = allTransactions.filter((t) => t.seriesId === tx.seriesId).sort((a, b) => (a.date < b.date ? -1 : 1));
      const firstDate = new Date(members[0].date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
      const lastDate = new Date(members[members.length - 1].date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
      const choice = await confirm({
        title: 'Delete transaction?',
        message: (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div>Part of a repeating series</div>
            <div>{members.length} occurrence{members.length === 1 ? '' : 's'}</div>
            <div>{firstDate} to {lastDate}</div>
          </div>
        ),
        destructive: true,
        extraActions: [
          { label: 'Delete just this one', value: 'single' },
          { label: 'Delete this & future occurrences', value: 'series' },
          { label: `Delete all occurrences (${members.length})`, value: 'all' },
        ],
      });
      if (choice === 'series') deleteTransactionAndFuture(tx.id);
      else if (choice === 'single') deleteTransaction(tx.id);
      else if (choice === 'all') deleteEntireSeries(tx.id);
      return;
    }
    const choice = await confirm({
      title: 'Delete transaction?',
      message: 'Delete this transaction? This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (choice === 'confirm') deleteTransaction(tx.id);
  };

  return (
    <div
      onClick={isLocked ? undefined : onPress}
      className={isLocked ? '' : 'app-pressable'}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '20px 20px',
        borderBottom: isLast ? 'none' : `1px solid ${scheme.textMuted}40`,
        borderLeft: showGoalBadge ? `4px solid ${badgeColor}` : 'none',
        paddingLeft: showGoalBadge ? 16 : 20,
        opacity: isLocked ? 0.45 : 1,
        cursor: isLocked ? 'default' : 'pointer',
      }}
      onMouseEnter={(e) => {
        // The row's container (MonthGroupCard) is scheme.surface now, so the hover
        // highlight needs a color distinct from that, not the same one.
        if (!isLocked) e.currentTarget.style.backgroundColor = scheme.cardBackground;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = 'transparent';
      }}
      onMouseDown={(e) => {
        // .app-pressable's :active state shrinks the row (scale(0.98)), which reveals a
        // sliver of whatever sits behind it — the MonthGroupCard container, colored
        // scheme.surface. Switching the row's own background to that same color for the
        // duration of the press means the revealed sliver is indistinguishable from the
        // row, instead of showing a visibly different color right where you tapped.
        if (!isLocked) e.currentTarget.style.backgroundColor = scheme.surface;
      }}
      onMouseUp={(e) => {
        if (!isLocked) e.currentTarget.style.backgroundColor = scheme.cardBackground;
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ color: scheme.text, fontWeight: 600, fontSize: 14 }}>{tx.title}</span>
        </div>
        <div style={{ fontSize: 13, fontWeight: 500, color: scheme.textMuted, marginTop: 4 }}>{longDayLabel(new Date(tx.date))}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
          {showGoalBadge && (
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: '#fff',
                backgroundColor: badgeColor,
                borderRadius: 999,
                padding: '2px 6px',
              }}
            >
              {badgeLabel}
            </span>
          )}
          {category ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: scheme.textMuted }}>
              <CategoryIcon name={category.icon} size={11} color={category.color} />
              {categoryName}
            </span>
          ) : retiredMeta ? (
            <span style={{ fontSize: 12, color: scheme.textMuted }}>{retiredMeta.name}</span>
          ) : null}
          {tx.seriesId && <span style={{ fontSize: 11, color: scheme.textMuted }}>↻ Recurring</span>}
        </div>
      </div>
      <span style={{ fontWeight: 700, fontSize: 15, color: tx.mode === 'spent' ? Palette.spent : Palette.earned, marginLeft: 'auto', paddingLeft: 16 }}>
        {sign}
        {formatCentsDisplay(tx.amountCents)}
      </span>
      {!isLocked && (
        <button
          onClick={handleDelete}
          style={{ background: 'none', border: 'none', color: scheme.textMuted, cursor: 'pointer', fontSize: 16, padding: 4 }}
          aria-label="Delete transaction"
        >
          ✕
        </button>
      )}
    </div>
  );
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function splitByDate(transactions: Transaction[]) {
  const today = startOfDay(new Date()).getTime();
  const upcoming: Transaction[] = [];
  const past: Transaction[] = [];
  for (const tx of transactions) {
    const day = startOfDay(new Date(tx.date)).getTime();
    if (day > today) upcoming.push(tx);
    else past.push(tx);
  }
  return { upcoming, past };
}

type MonthGroup = { key: string; label: string; items: Transaction[] };

function groupByMonth(transactions: Transaction[], reverse: boolean): MonthGroup[] {
  const map = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const d = new Date(tx.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const list = map.get(key);
    if (list) list.push(tx);
    else map.set(key, [tx]);
  }

  const today = startOfDay(new Date());
  const sortedKeys = Array.from(map.keys()).sort();
  const ordered = reverse ? sortedKeys.reverse() : sortedKeys;

  return ordered.map((key) => {
    const [year, month] = key.split('-').map(Number);
    const date = new Date(year, month - 1, 1);
    return {
      key,
      label: monthLabel(date, today),
      items: map
        .get(key)!
        .slice()
        .sort((a, b) => (a.date < b.date ? -1 : 1) * (reverse ? -1 : 1)),
    };
  });
}

function monthLabel(date: Date, today: Date): string {
  if (date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth()) return 'This month';
  return date.toLocaleDateString(undefined, {
    month: 'long',
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  });
}

function longDayLabel(date: Date): string {
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  });
}
