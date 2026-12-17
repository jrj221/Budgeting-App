import { MODE_LABELS, Palette, submitButtonLabel } from '@budget/shared';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { IoBan } from 'react-icons/io5';
import { AmountInput } from '../amount-input';
import { CategoryIcon } from '../category-icon';
import { useAppTheme } from '../../contexts/theme-context';
import { useGoals } from '../../contexts/goals-context';
import { useTransactions } from '../../contexts/transactions-context';
import { useAddTransactionCard } from '../../hooks/use-add-transaction-card';
import { EditCategoriesModal, sortByName } from '../categories/edit-categories-modal';
import { Card } from '../ui/card';
import { DatePicker } from '../ui/date-picker';
import { RepeatConfigEditor } from '../ui/repeat-config-editor';

export function AddTransactionScreen() {
  const { scheme } = useAppTheme();
  const { addTransactions } = useTransactions();
  const { getGoalByCategory } = useGoals();
  const card = useAddTransactionCard({ onSubmit: addTransactions });
  const [justAdded, setJustAdded] = useState(false);
  const [editCategoriesOpen, setEditCategoriesOpen] = useState(false);

  // Alphabetical, so a category is always where you expect it. Funds are included (spend from a
  // fund by picking it); "None" is always first.
  const sortedCategories = useMemo(() => sortByName(card.categories), [card.categories]);

  const selectedCategory = card.categories.find((c) => c.id === card.draft.categoryId) ?? null;
  const linkedGoal = selectedCategory?.isGoal ? getGoalByCategory(selectedCategory.id) : null;
  const isGoalTx = !!linkedGoal;

  // Picking a goal as the category means this transaction is a contribution/withdrawal
  // against that goal — the title is derived from the goal's name, same as Edit Transaction
  // does for existing goal transactions, so it stays locked rather than editable free text.
  useEffect(() => {
    if (!linkedGoal) return;
    const autoTitle = card.draft.mode === 'spent' ? `Save toward ${linkedGoal.name}` : `Withdraw from ${linkedGoal.name}`;
    if (card.draft.title !== autoTitle) card.setTitle(autoTitle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedGoal, card.draft.mode]);

  const handleSubmit = () => {
    card.submit();
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 880, margin: '0 auto' }}>
      <h1 style={{ fontSize: 30, fontWeight: 700, margin: 0 }}>Add Transaction</h1>

      <div style={{ display: 'flex', borderRadius: 'var(--radius-pill)', backgroundColor: scheme.surface, padding: 4 }}>
        {(['spent', 'earned'] as const).map((mode) => {
          const active = card.draft.mode === mode;
          return (
            <button
              key={mode}
              onClick={() => card.setMode(mode)}
              className="app-pressable"
              style={{
                flex: 1,
                padding: '10px 0',
                borderRadius: 'var(--radius-pill)',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 600,
                backgroundColor: active ? (mode === 'spent' ? Palette.spent : Palette.earned) : 'transparent',
                color: active ? '#fff' : scheme.textMuted,
              }}
            >
              {MODE_LABELS[mode]}
            </button>
          );
        })}
      </div>

      <Card padding="lg" className="app-slide-up">
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 24 }}>
          <div>
            <div style={{ fontSize: 13, color: scheme.textMuted, marginBottom: 10 }}>Amount</div>
            <AmountInput
              digits={card.draft.amountDigits}
              onChangeDigits={card.setAmountFromInput}
              style={{ color: scheme.text }}
            />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <label style={{ fontSize: 13, color: scheme.textMuted }}>Date</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 13, color: scheme.textMuted }}>Repeat</span>
                <TogglePill checked={card.repeat.enabled} onChange={card.setRepeatEnabled} scheme={scheme} />
              </div>
            </div>
            <DatePicker value={card.draft.date} onChange={card.setDate} style={{ width: '100%' }} />

            {card.repeat.enabled && (
              <div className="app-fade-in" style={{ marginTop: 14 }}>
                <RepeatConfigEditor repeat={card.repeat} onChange={card.setRepeat} />
              </div>
            )}
          </div>
        </div>

        <div style={{ borderTop: `1px solid ${scheme.border}`, margin: '20px 0' }} />

        <label style={{ display: 'block', fontSize: 13, color: scheme.textMuted, marginBottom: 8 }}>Title</label>
        {isGoalTx ? (
          <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-md)', backgroundColor: scheme.surface, color: scheme.text, border: `1px solid ${scheme.border}`, boxSizing: 'border-box' }}>
            {card.draft.title}
          </div>
        ) : (
          <input
            value={card.draft.title}
            onChange={(e) => card.setTitle(e.target.value)}
            placeholder={card.draft.mode === 'earned' ? 'Unnamed Earning' : 'Unnamed Expense'}
            style={{
              width: '100%',
              fontSize: 16,
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              border: `1px solid ${card.titleError ? Palette.spent : scheme.border}`,
              backgroundColor: scheme.surface,
              color: scheme.text,
              boxSizing: 'border-box',
            }}
          />
        )}
        {card.titleError && (
          <div style={{ color: Palette.spent, fontSize: 12, marginTop: 6 }}>Please enter a title.</div>
        )}
      </Card>

      {card.draft.mode === 'spent' && (
        <Card className="app-slide-up">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ fontSize: 13, color: scheme.textMuted }}>Category</div>
            <button
              onClick={() => setEditCategoriesOpen(true)}
              className="app-pressable"
              style={{ background: 'none', border: 'none', color: scheme.lineChart, fontSize: 15, fontWeight: 600, cursor: 'pointer', padding: '2px 4px' }}
            >
              Edit
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <CategoryChoice
              label="None"
              active={card.draft.categoryId === null}
              onClick={() => card.selectCategory(null)}
              icon={<IoBan size={14} color={scheme.textMuted} />}
            />
            {sortedCategories.map((cat) => (
              <CategoryChoice
                key={cat.id}
                label={cat.name}
                active={card.draft.categoryId === cat.id}
                onClick={() => card.selectCategory(cat.id)}
                icon={<CategoryIcon name={cat.icon} size={14} color={cat.color} />}
              />
            ))}
          </div>
        </Card>
      )}

      <EditCategoriesModal open={editCategoriesOpen} onClose={() => setEditCategoriesOpen(false)} />

      <button
        onClick={handleSubmit}
        disabled={!card.canSubmit}
        className="app-pressable"
        style={{
          padding: '14px 0',
          borderRadius: 'var(--radius-pill)',
          border: 'none',
          fontSize: 16,
          fontWeight: 600,
          color: '#fff',
          cursor: card.canSubmit ? 'pointer' : 'default',
          backgroundColor: card.canSubmit ? (card.draft.mode === 'spent' ? Palette.spent : Palette.earned) : Palette.submitDisabled,
        }}
      >
        {justAdded ? 'Added!' : submitButtonLabel(card.draft.mode)}
      </button>
    </div>
  );
}

function TogglePill({
  checked,
  onChange,
  scheme,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  scheme: { border: string; surface: string; lineChart: string };
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="app-pressable"
      style={{
        width: 40,
        height: 22,
        borderRadius: 999,
        border: `1px solid ${checked ? scheme.lineChart : scheme.border}`,
        backgroundColor: checked ? scheme.lineChart : scheme.surface,
        cursor: 'pointer',
        position: 'relative',
        padding: 0,
        flexShrink: 0,
        transition: 'background-color 150ms ease-out, border-color 150ms ease-out',
      }}
    >
      <span
        style={{
          position: 'absolute',
          top: 2,
          left: checked ? 20 : 2,
          width: 16,
          height: 16,
          borderRadius: '50%',
          backgroundColor: '#fff',
          boxShadow: 'var(--shadow-sm)',
          transition: 'left 150ms ease-out',
        }}
      />
    </button>
  );
}

function CategoryChoice({
  label,
  active,
  onClick,
  icon,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
}) {
  const { scheme } = useAppTheme();
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className="app-pressable"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '8px 14px',
        borderRadius: 'var(--radius-pill)',
        border: `1px solid ${active ? scheme.lineChart : scheme.border}`,
        backgroundColor: active ? scheme.lineChart + '22' : scheme.surface,
        color: scheme.text,
        cursor: 'pointer',
      }}
    >
      {icon}
      {label}
    </button>
  );
}
