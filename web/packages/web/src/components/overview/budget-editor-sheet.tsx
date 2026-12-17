import { Palette, pickNextCategoryColor, type Category } from '@budget/shared';
import { useEffect, useState } from 'react';
import { IoTrashOutline } from 'react-icons/io5';
import { useAppTheme } from '../../contexts/theme-context';
import { useCategories } from '../../contexts/categories-context';
import type { BudgetCardView } from '../../hooks/use-budget-card-view';
import { AppearanceButton } from '../categories/appearance-button';
import { CategoryEditorModal } from '../ui/category-editor-modal';
import { useDialog } from '../ui/confirm-dialog';
import { Modal } from '../ui/modal';
import { TogglePill } from '../ui/toggle-pill';

const VIEW_LABELS: Record<BudgetCardView, string> = { bar: 'Progress Bar', fill: 'Fill' };

type AppearanceTarget = { kind: 'edit'; id: string } | { kind: 'new' } | null;

const dollarsToCents = (raw: string): number | null => {
  const dollars = parseInt(raw.replace(/\D/g, ''), 10);
  return Number.isFinite(dollars) && dollars > 0 ? dollars * 100 : null;
};
const centsToDraft = (cents: number | null | undefined) => (cents != null ? String(Math.round(cents / 100)) : '');

/** Budget categories: weekly/monthly limits, rollover, plus per-category icon, colour and name. */
export function BudgetEditorSheet({
  visible,
  onClose,
  view,
  onViewChange,
}: {
  visible: boolean;
  onClose: () => void;
  view: BudgetCardView;
  onViewChange: (view: BudgetCardView) => void;
}) {
  const { scheme } = useAppTheme();
  const { confirm } = useDialog();
  const {
    categories,
    addCategory,
    deleteCategory,
    renameCategory,
    setCategoryColor,
    setCategoryIcon,
    setCategoryBudget,
    updateCategory,
  } = useCategories();

  const [target, setTarget] = useState<AppearanceTarget>(null);
  const [newIcon, setNewIcon] = useState('tag');
  const [newColor, setNewColor] = useState<string>(() => pickNextCategoryColor(categories.map((c) => c.color)));
  const editing = target?.kind === 'edit' ? categories.find((c) => c.id === target.id) ?? null : null;

  const remove = async (cat: Category) => {
    const choice = await confirm({
      title: `Delete "${cat.name}"?`,
      message: 'Any transactions currently in this category will become uncategorized. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (choice === 'confirm') deleteCategory(cat.id);
  };

  return (
    <Modal visible={visible} onClose={onClose} maxWidth={560} title="Budget">
      <div style={{ display: 'flex', backgroundColor: scheme.toggleTrack, borderRadius: 'var(--radius-pill)', padding: 3, marginBottom: 14 }}>
        {(Object.keys(VIEW_LABELS) as BudgetCardView[]).map((v) => {
          const active = view === v;
          return (
            <button
              key={v}
              onClick={() => onViewChange(v)}
              className="app-pressable"
              style={{
                flex: 1,
                padding: '8px 0',
                borderRadius: 'var(--radius-pill)',
                border: 'none',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: active ? 700 : 500,
                backgroundColor: active ? scheme.background : 'transparent',
                color: active ? scheme.text : scheme.textMuted,
                boxShadow: active ? 'var(--shadow-sm)' : 'none',
              }}
            >
              {VIEW_LABELS[v]}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '62vh', overflowY: 'auto', paddingRight: 2 }}>
        {categories
          .filter((c) => !c.isGoal && !c.isFund)
          .map((cat) => (
            <BudgetRow
              key={cat.id}
              cat={cat}
              onPickAppearance={() => setTarget({ kind: 'edit', id: cat.id })}
              onRename={renameCategory}
              onDelete={() => remove(cat)}
              onSetBudget={setCategoryBudget}
              onUpdate={updateCategory}
            />
          ))}

        <AddBudgetRow
          icon={newIcon}
          color={newColor}
          onPickAppearance={() => setTarget({ kind: 'new' })}
          onAdd={(name, rollover) => {
            const added = addCategory(name, newColor, false, newIcon);
            if (!added) return false;
            if (rollover.enabled) {
              updateCategory(added.id, {
                rollover: true,
                rolloverMaxCents: rollover.maxCents,
                rolloverStart: new Date().toISOString(),
              });
            }
            setNewIcon('tag');
            setNewColor(pickNextCategoryColor([...categories.map((c) => c.color), newColor]));
            return true;
          }}
        />
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
        <button
          onClick={onClose}
          className="app-pressable"
          style={{ background: 'none', border: 'none', color: scheme.lineChart, fontWeight: 600, fontSize: 15, cursor: 'pointer', padding: '4px 6px' }}
        >
          Done
        </button>
      </div>

      {target && (
        <CategoryEditorModal
          open
          mode="appearance"
          initial={
            target.kind === 'new'
              ? { color: newColor, icon: newIcon }
              : { color: editing?.color ?? newColor, icon: editing?.icon ?? 'tag' }
          }
          onClose={() => setTarget(null)}
          onSave={(color, icon) => {
            if (target.kind === 'new') {
              setNewColor(color);
              setNewIcon(icon);
            } else if (editing) {
              if (icon !== editing.icon) setCategoryIcon(editing.id, icon);
              if (color !== editing.color) setCategoryColor(editing.id, color);
            }
          }}
        />
      )}
    </Modal>
  );
}

function MoneyInput({
  value,
  onChange,
  onCommit,
  placeholder = '$',
}: {
  value: string;
  onChange: (digits: string) => void;
  onCommit: () => void;
  placeholder?: string;
}) {
  const { scheme } = useAppTheme();
  return (
    <input
      inputMode="numeric"
      placeholder={placeholder}
      value={value ? `$${value}` : ''}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
      onBlur={onCommit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      style={{
        width: 120,
        padding: '8px 10px',
        textAlign: 'right',
        fontSize: 14,
        borderRadius: 'var(--radius-sm)',
        border: `1px solid ${scheme.border}`,
        backgroundColor: scheme.background,
        color: scheme.text,
      }}
    />
  );
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  const { scheme } = useAppTheme();
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <span style={{ fontSize: 13, color: scheme.textMuted, whiteSpace: 'nowrap' }}>{label}</span>
      {children}
    </div>
  );
}

function BudgetRow({
  cat,
  onPickAppearance,
  onRename,
  onDelete,
  onSetBudget,
  onUpdate,
}: {
  cat: Category;
  onPickAppearance: () => void;
  onRename: (id: string, name: string) => void;
  onDelete: () => void;
  onSetBudget: (id: string, weeklyCents: number | null, monthlyOverrideCents: number | null) => void;
  onUpdate: (id: string, patch: Partial<Category>) => void;
}) {
  const { scheme } = useAppTheme();
  const [name, setName] = useState(cat.name);
  // Monthly defaults to weekly × 4 whenever it isn't set, and stays editable.
  const effectiveMonthly = cat.monthlyOverrideCents ?? (cat.weeklyBudgetCents != null ? cat.weeklyBudgetCents * 4 : null);
  const [weeklyDraft, setWeeklyDraft] = useState(centsToDraft(cat.weeklyBudgetCents));
  const [monthlyDraft, setMonthlyDraft] = useState(centsToDraft(effectiveMonthly));
  const [maxDraft, setMaxDraft] = useState(centsToDraft(cat.rolloverMaxCents));

  useEffect(() => {
    setName(cat.name);
    setWeeklyDraft(centsToDraft(cat.weeklyBudgetCents));
    setMonthlyDraft(centsToDraft(effectiveMonthly));
    setMaxDraft(centsToDraft(cat.rolloverMaxCents));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat.id, cat.name, cat.weeklyBudgetCents, cat.monthlyOverrideCents, cat.rolloverMaxCents]);

  const commitName = () => {
    const trimmed = name.trim();
    if (trimmed && trimmed !== cat.name) onRename(cat.id, trimmed);
    else setName(cat.name);
  };

  const commitWeekly = () => {
    const weekly = dollarsToCents(weeklyDraft);
    const wasAuto =
      cat.monthlyOverrideCents == null ||
      (cat.weeklyBudgetCents != null && cat.monthlyOverrideCents === cat.weeklyBudgetCents * 4);
    const monthly = wasAuto ? (weekly != null ? weekly * 4 : null) : cat.monthlyOverrideCents;
    onSetBudget(cat.id, weekly, monthly);
  };

  const commitMonthly = () => {
    const monthly = dollarsToCents(monthlyDraft) ?? (cat.weeklyBudgetCents != null ? cat.weeklyBudgetCents * 4 : null);
    onSetBudget(cat.id, cat.weeklyBudgetCents, monthly);
  };

  return (
    <div style={{ padding: 12, borderRadius: 'var(--radius-md)', backgroundColor: scheme.surface, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <AppearanceButton icon={cat.icon} color={cat.color} onClick={onPickAppearance} />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
          aria-label={`Rename ${cat.name}`}
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: 15,
            fontWeight: 600,
            color: scheme.text,
            background: 'none',
            border: 'none',
            padding: '6px 0',
            textDecoration: 'underline',
            textDecorationColor: scheme.textMuted,
            textUnderlineOffset: 4,
          }}
        />
        <button
          onClick={onDelete}
          aria-label={`Delete ${cat.name}`}
          className="app-pressable"
          style={{ background: 'none', border: 'none', color: Palette.spent, cursor: 'pointer', display: 'flex', padding: 6 }}
        >
          <IoTrashOutline size={18} />
        </button>
      </div>

      <FieldRow label="Weekly">
        <MoneyInput value={weeklyDraft} onChange={setWeeklyDraft} onCommit={commitWeekly} />
      </FieldRow>
      <FieldRow label="Monthly">
        <MoneyInput value={monthlyDraft} onChange={setMonthlyDraft} onCommit={commitMonthly} />
      </FieldRow>
      <FieldRow label="Allow rollover">
        <TogglePill
          value={!!cat.rollover}
          ariaLabel="Allow rollover"
          onValueChange={(on) =>
            onUpdate(cat.id, on ? { rollover: true, rolloverStart: new Date().toISOString() } : { rollover: false })
          }
        />
      </FieldRow>
      {cat.rollover && (
        <FieldRow label="Max Rollover">
          <MoneyInput
            value={maxDraft}
            onChange={setMaxDraft}
            onCommit={() => onUpdate(cat.id, { rolloverMaxCents: dollarsToCents(maxDraft) })}
            placeholder="No max"
          />
        </FieldRow>
      )}
    </div>
  );
}

function AddBudgetRow({
  icon,
  color,
  onPickAppearance,
  onAdd,
}: {
  icon: string;
  color: string;
  onPickAppearance: () => void;
  onAdd: (name: string, rollover: { enabled: boolean; maxCents: number | null }) => boolean;
}) {
  const { scheme } = useAppTheme();
  const [name, setName] = useState('');
  const [rollover, setRollover] = useState(false);
  const [maxDraft, setMaxDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const trimmed = name.trim();

  const submit = () => {
    if (!trimmed) return;
    if (!onAdd(trimmed, { enabled: rollover, maxCents: dollarsToCents(maxDraft) })) {
      setError('A budget, goal or fund with that name already exists.');
      return;
    }
    setError(null);
    setName('');
    setRollover(false);
    setMaxDraft('');
  };

  return (
    <div style={{ padding: 12, borderRadius: 'var(--radius-md)', border: `1px solid ${scheme.border}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <AppearanceButton icon={icon} color={color} onClick={onPickAppearance} />
        <span style={{ fontWeight: 700, color: scheme.text, fontSize: 14 }}>Add a budget</span>
      </div>
      <input
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit();
        }}
        placeholder="Budget name"
        style={{
          padding: '10px 12px',
          fontSize: 14,
          borderRadius: 'var(--radius-md)',
          border: `1px solid ${scheme.border}`,
          backgroundColor: scheme.background,
          color: scheme.text,
        }}
      />
      <FieldRow label="Allow rollover">
        <TogglePill value={rollover} onValueChange={setRollover} ariaLabel="Allow rollover" />
      </FieldRow>
      {rollover && (
        <FieldRow label="Max Rollover">
          <MoneyInput value={maxDraft} onChange={setMaxDraft} onCommit={() => {}} placeholder="No max" />
        </FieldRow>
      )}
      {error && <div style={{ color: Palette.spent, fontSize: 12 }}>{error}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          onClick={submit}
          disabled={!trimmed}
          className="app-pressable"
          style={{
            padding: '9px 22px',
            borderRadius: 'var(--radius-pill)',
            border: 'none',
            backgroundColor: trimmed ? scheme.lineChart : Palette.submitDisabled,
            color: '#fff',
            fontWeight: 600,
            cursor: trimmed ? 'pointer' : 'default',
          }}
        >
          Add
        </button>
      </div>
    </div>
  );
}
