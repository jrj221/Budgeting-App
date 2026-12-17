import { computeFundBalanceCents, generateId, Palette, pickNextCategoryColor, type Category } from '@budget/shared';
import { useEffect, useMemo, useState } from 'react';
import { IoTrashOutline } from 'react-icons/io5';
import { useAppTheme } from '../../contexts/theme-context';
import { useCategories } from '../../contexts/categories-context';
import { useTransactions } from '../../contexts/transactions-context';
import { AmountInput } from '../amount-input';
import { AppearanceButton } from '../categories/appearance-button';
import { CategoryEditorModal } from '../ui/category-editor-modal';
import { useDialog } from '../ui/confirm-dialog';
import { Modal } from '../ui/modal';
import { TogglePill } from '../ui/toggle-pill';

type AppearanceTarget = { kind: 'edit'; id: string } | { kind: 'new' } | null;

/** Manage funds: rename, change icon or amount, delete, and add new ones. */
export function FundsEditorSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { scheme } = useAppTheme();
  const { confirm } = useDialog();
  const { categories, addFund, updateCategory, renameCategory, setCategoryIcon, setCategoryColor, deleteCategory } =
    useCategories();
  const { transactions, addTransactions } = useTransactions();

  const funds = useMemo(() => categories.filter((c) => c.isFund), [categories]);

  const [target, setTarget] = useState<AppearanceTarget>(null);
  const [newIcon, setNewIcon] = useState('piggy-bank');
  const [newColor, setNewColor] = useState<string>(() => pickNextCategoryColor(categories.map((c) => c.color)));
  const [newName, setNewName] = useState('');
  const [newDigits, setNewDigits] = useState('');
  const [newIsIncome, setNewIsIncome] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editing = target?.kind === 'edit' ? categories.find((c) => c.id === target.id) ?? null : null;

  const createFund = () => {
    const name = newName.trim();
    if (!name) return;
    const cents = parseInt(newDigits || '0', 10);
    // As income, the amount arrives as an earned transaction (so it also raises the balance) and
    // that transaction is what funds the fund; otherwise it's money already in the balance.
    const asIncome = newIsIncome && cents > 0;
    const created = addFund(name, asIncome ? 0 : cents, newColor);
    if (!created) {
      setError('A budget, goal or fund with that name already exists.');
      return;
    }
    setCategoryIcon(created.id, newIcon);
    if (asIncome) {
      addTransactions([
        {
          id: generateId('tx'),
          seriesId: null,
          mode: 'earned',
          amountCents: cents,
          title: name,
          date: new Date().toISOString(),
          categoryId: created.id,
        },
      ]);
    }
    setNewIsIncome(false);
    setError(null);
    setNewName('');
    setNewDigits('');
    setNewIcon('piggy-bank');
    setNewColor(pickNextCategoryColor([...categories.map((c) => c.color), newColor]));
  };

  const remove = async (cat: Category) => {
    const choice = await confirm({
      title: `Delete "${cat.name}"?`,
      message: 'The fund is removed. Transactions logged against it are kept.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (choice === 'confirm') deleteCategory(cat.id);
  };

  return (
    <Modal visible={visible} onClose={onClose} maxWidth={520} title="Funds">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '62vh', overflowY: 'auto', paddingRight: 2 }}>
        {funds.map((cat) => (
          <FundRow
            key={cat.id}
            cat={cat}
            balance={computeFundBalanceCents(transactions, cat)}
            onPickAppearance={() => setTarget({ kind: 'edit', id: cat.id })}
            onRename={renameCategory}
            onSetBalance={(balance) =>
              // Keep logged activity; move the starting amount so the balance equals what was typed.
              updateCategory(cat.id, {
                fundDepositedCents: Math.max(
                  0,
                  balance - (computeFundBalanceCents(transactions, cat) - (cat.fundDepositedCents ?? 0)),
                ),
              })
            }
            onDelete={() => remove(cat)}
          />
        ))}

        <div style={{ padding: 12, borderRadius: 'var(--radius-md)', border: `1px solid ${scheme.border}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AppearanceButton icon={newIcon} color={newColor} onClick={() => setTarget({ kind: 'new' })} />
            <span style={{ fontWeight: 700, color: scheme.text, fontSize: 14 }}>Add a fund</span>
          </div>
          <input
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') createFund();
            }}
            placeholder="Fund name"
            style={{
              padding: '10px 12px',
              fontSize: 14,
              borderRadius: 'var(--radius-md)',
              border: `1px solid ${scheme.border}`,
              backgroundColor: scheme.background,
              color: scheme.text,
            }}
          />
          <div style={{ backgroundColor: scheme.background, borderRadius: 12, padding: '8px 14px' }}>
            <AmountInput digits={newDigits} onChangeDigits={setNewDigits} size={24} focusedColor={scheme.lineChart} style={{ color: scheme.text }} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '4px 0' }}>
            <div style={{ flex: 1, fontSize: 15, fontWeight: 600, color: scheme.text }}>Count as new income</div>
            <TogglePill value={newIsIncome} onValueChange={setNewIsIncome} ariaLabel="Count as new income" />
          </div>
          {error && <div style={{ color: Palette.spent, fontSize: 12 }}>{error}</div>}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              onClick={createFund}
              disabled={!newName.trim()}
              className="app-pressable"
              style={{
                padding: '9px 22px',
                borderRadius: 'var(--radius-pill)',
                border: 'none',
                backgroundColor: newName.trim() ? scheme.lineChart : Palette.submitDisabled,
                color: '#fff',
                fontWeight: 600,
                cursor: newName.trim() ? 'pointer' : 'default',
              }}
            >
              Add
            </button>
          </div>
        </div>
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
              : { color: editing?.color ?? newColor, icon: editing?.icon ?? 'piggy-bank' }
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

function FundRow({
  cat,
  balance,
  onPickAppearance,
  onRename,
  onSetBalance,
  onDelete,
}: {
  cat: Category;
  balance: number;
  onPickAppearance: () => void;
  onRename: (id: string, name: string) => void;
  onSetBalance: (balanceCents: number) => void;
  onDelete: () => void;
}) {
  const { scheme } = useAppTheme();
  const [name, setName] = useState(cat.name);
  const [digits, setDigits] = useState(String(Math.max(0, balance)));

  useEffect(() => setName(cat.name), [cat.name]);
  useEffect(() => setDigits(String(Math.max(0, balance))), [balance]);

  return (
    <div style={{ padding: 12, borderRadius: 'var(--radius-md)', backgroundColor: scheme.surface, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <AppearanceButton icon={cat.icon} color={cat.color} onClick={onPickAppearance} />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            const t = name.trim();
            if (t && t !== cat.name) onRename(cat.id, t);
            else setName(cat.name);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
          aria-label={`Rename ${cat.name}`}
          style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, color: scheme.text, background: 'none', border: 'none', padding: '6px 0' }}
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
      <div style={{ backgroundColor: scheme.background, borderRadius: 12, padding: '8px 14px' }}>
        <AmountInput
          digits={digits}
          onChangeDigits={setDigits}
          onBlur={() => onSetBalance(parseInt(digits || '0', 10))}
          size={22}
          focusedColor={scheme.lineChart}
          style={{ color: scheme.text }}
        />
      </div>
    </div>
  );
}
