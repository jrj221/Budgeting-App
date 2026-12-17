import { formatCentsDisplay, makeInitialRepeatConfig, ModeColors, Palette, type RepeatConfig, type Transaction, type TransactionMode } from '@budget/shared';
import { useEffect, useMemo, useState } from 'react';
import { IoPencil } from 'react-icons/io5';
import { AmountInput } from '../amount-input';
import { useAppTheme } from '../../contexts/theme-context';
import { useCategories } from '../../contexts/categories-context';
import { useGoals } from '../../contexts/goals-context';
import { useTransactions } from '../../contexts/transactions-context';
import { CategoryDropdown } from '../ui/dropdown';
import { DatePicker } from '../ui/date-picker';
import { Modal } from '../ui/modal';
import { RepeatConfigEditor } from '../ui/repeat-config-editor';
import { useDialog } from '../ui/confirm-dialog';

type EditTransactionSheetProps = {
  visible: boolean;
  transaction: Transaction | null;
  onClose: () => void;
};

export function EditTransactionSheet({ visible, transaction, onClose }: EditTransactionSheetProps) {
  const { scheme } = useAppTheme();
  const { categories, getCategory } = useCategories();
  const { getGoalByCategory } = useGoals();
  const {
    transactions,
    updateTransaction,
    updateTransactionAndFuture,
    updateEntireSeries,
    deleteTransaction,
    deleteTransactionAndFuture,
    deleteEntireSeries,
    editSeriesRepeat,
  } = useTransactions();
  const { confirm, info } = useDialog();

  const [mode, setMode] = useState<TransactionMode>('spent');
  const [amountDigits, setAmountDigits] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState<Date>(new Date());
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [editingRepeat, setEditingRepeat] = useState(false);
  const [repeatDraft, setRepeatDraft] = useState<RepeatConfig>(() => makeInitialRepeatConfig());

  useEffect(() => {
    if (!transaction) return;
    setMode(transaction.mode);
    setAmountDigits(String(transaction.amountCents));
    setTitle(transaction.title);
    setDate(new Date(transaction.date));
    setCategoryId(transaction.categoryId);
    setEditingRepeat(false);
    setRepeatDraft(makeInitialRepeatConfig(new Date(transaction.date)));
  }, [transaction]);

  // Sorted shortest-name-first so the wrapped pill grid reads as roughly justified columns
  // instead of a jumble of wildly different widths (same treatment as Add Transaction).
  // Alphabetical, with "None" first (the dropdown adds that itself).
  const sortedCategories = useMemo(
    () => categories.slice().sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
    [categories],
  );

  if (!visible || !transaction) return null;

  const isSeries = !!transaction.seriesId;
  const seriesMembers = isSeries ? transactions.filter((t) => t.seriesId === transaction.seriesId) : [];
  const seriesInfo =
    seriesMembers.length > 0
      ? (() => {
          const sorted = seriesMembers.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
          return {
            count: sorted.length,
            firstDate: new Date(sorted[0].date),
            lastDate: new Date(sorted[sorted.length - 1].date),
          };
        })()
      : null;
  const txCategory = getCategory(transaction.categoryId);
  const isGoalTx = !!txCategory?.isGoal;
  const linkedGoal = isGoalTx ? getGoalByCategory(transaction.categoryId) : null;
  const goalColor = txCategory?.color ?? Palette.brand;

  const autoGoalTitle = (m: TransactionMode) =>
    linkedGoal ? (m === 'spent' ? `Save toward ${linkedGoal.name}` : `Withdraw from ${linkedGoal.name}`) : title;

  const effectiveTitle = isGoalTx ? autoGoalTitle(mode) : title.trim();
  const canSubmit = parseInt(amountDigits || '0', 10) > 0 && effectiveTitle.length > 0;
  const originalCategory = categories.find((c) => c.id === transaction.categoryId) ?? null;

  const isDirty =
    mode !== transaction.mode ||
    parseInt(amountDigits || '0', 10) !== transaction.amountCents ||
    title !== transaction.title ||
    date.toISOString() !== transaction.date ||
    categoryId !== transaction.categoryId;

  const handleRequestClose = async () => {
    if (isDirty) {
      const choice = await confirm({
        title: 'Discard changes?',
        message: 'Discard unsaved changes to this transaction?',
        confirmLabel: 'Discard',
        destructive: true,
      });
      if (choice !== 'confirm') return;
    }
    onClose();
  };

  const buildPatch = () => ({
    mode,
    amountCents: parseInt(amountDigits || '0', 10),
    title: effectiveTitle,
    date: date.toISOString(),
    categoryId,
  });

  const checkGoalBalance = (): { ok: boolean; resultingNet: number } => {
    if (!isGoalTx || !linkedGoal) return { ok: true, resultingNet: 0 };
    const newAmount = parseInt(amountDigits || '0', 10);
    let otherNet = 0;
    for (const tx of transactions) {
      if (tx.id === transaction.id) continue;
      if (tx.categoryId !== linkedGoal.categoryId) continue;
      if (tx.mode === 'spent') otherNet += tx.amountCents;
      else if (tx.mode === 'earned') otherNet -= tx.amountCents;
    }
    const delta = mode === 'spent' ? newAmount : -newAmount;
    return { ok: otherNet + delta >= 0, resultingNet: otherNet + delta };
  };

  const handleSaveOnly = async () => {
    if (!canSubmit) return;
    if (isGoalTx) {
      const { ok, resultingNet } = checkGoalBalance();
      if (!ok) {
        await info({
          title: 'Not enough in this goal',
          message: `Saving this change would push your "${linkedGoal!.name}" goal balance to ${formatCentsDisplay(resultingNet)}. You can't withdraw more than is currently saved.`,
        });
        return;
      }
    }
    updateTransaction(transaction.id, buildPatch());
    onClose();
  };

  const handleSaveAndFuture = () => {
    if (!canSubmit) return;
    updateTransactionAndFuture(transaction.id, buildPatch());
    onClose();
  };

  const handleSaveAll = () => {
    if (!canSubmit) return;
    updateEntireSeries(transaction.id, buildPatch());
    onClose();
  };

  const handleSaveRepeat = async () => {
    const choice = await confirm({
      title: 'Change repeat pattern?',
      message: 'This replaces every future occurrence in the series with the new pattern, starting from this transaction. Past occurrences are unaffected.',
      confirmLabel: 'Save pattern',
      destructive: true,
    });
    if (choice !== 'confirm') return;
    editSeriesRepeat(transaction.id, repeatDraft);
    setEditingRepeat(false);
    onClose();
  };

  const handleDeleteOnly = async () => {
    const choice = await confirm({
      title: 'Delete transaction?',
      message: 'Delete this transaction? This removes only this entry.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (choice === 'confirm') {
      deleteTransaction(transaction.id);
      onClose();
    }
  };

  const handleDeleteAndFuture = async () => {
    const choice = await confirm({
      title: 'Delete series?',
      message: 'Delete this and all future occurrences in the series?',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (choice === 'confirm') {
      deleteTransactionAndFuture(transaction.id);
      onClose();
    }
  };

  const handleDeleteEntireSeries = async () => {
    const choice = await confirm({
      title: 'Delete all occurrences?',
      message: `Delete all ${seriesInfo?.count ?? ''} occurrences in this series, including past ones? This cannot be undone.`,
      confirmLabel: 'Delete all',
      destructive: true,
    });
    if (choice === 'confirm') {
      deleteEntireSeries(transaction.id);
      onClose();
    }
  };

  return (
    <Modal visible={visible} onClose={handleRequestClose} maxWidth={480} title="Edit transaction">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {isGoalTx && linkedGoal && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 12, borderRadius: 'var(--radius-md)', backgroundColor: goalColor + '22', borderLeft: `4px solid ${goalColor}` }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: scheme.text }}>
                {mode === 'spent' ? 'Goal contribution' : 'Goal withdrawal'}
              </div>
              <div style={{ fontSize: 12, color: scheme.textMuted }}>{linkedGoal.name} · Title and category are managed by the goal.</div>
            </div>
          </div>
        )}

        {isSeries && seriesInfo && (
          <div style={{ padding: 12, borderRadius: 'var(--radius-md)', backgroundColor: scheme.surface, border: `1px solid ${scheme.border}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: scheme.text, marginBottom: 2 }}>Part of a repeating series</div>
                <div style={{ fontSize: 12, color: scheme.textMuted }}>
                  {seriesInfo.count} occurrence{seriesInfo.count === 1 ? '' : 's'}, {formatSeriesDate(seriesInfo.firstDate)} to{' '}
                  {formatSeriesDate(seriesInfo.lastDate)}
                </div>
              </div>
              <button
                onClick={() => setEditingRepeat((v) => !v)}
                title="Edit repeat pattern"
                aria-label="Edit repeat pattern"
                className="app-pressable"
                style={{ background: 'none', border: 'none', color: scheme.lineChart, cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center', flexShrink: 0 }}
              >
                <IoPencil size={14} />
              </button>
            </div>

            {editingRepeat && (
              <div className="app-fade-in" style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${scheme.border}` }}>
                <RepeatConfigEditor repeat={repeatDraft} onChange={setRepeatDraft} />
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button
                    onClick={handleSaveRepeat}
                    className="app-pressable"
                    style={{ flex: 1, padding: '10px 0', borderRadius: 'var(--radius-md)', border: 'none', backgroundColor: scheme.lineChart, color: '#fff', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Save pattern
                  </button>
                  <button
                    onClick={() => setEditingRepeat(false)}
                    className="app-pressable"
                    style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', border: `1px solid ${scheme.border}`, backgroundColor: 'transparent', color: scheme.textMuted, cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', backgroundColor: scheme.toggleTrack, borderRadius: 'var(--radius-md)', padding: 3 }}>
          {(['spent', 'earned'] as TransactionMode[]).map((m) => {
            const active = mode === m;
            return (
              <button
                key={m}
                onClick={() => setMode(m)}
                className="app-pressable"
                style={{
                  flex: 1,
                  padding: '8px 0',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: active ? 700 : 500,
                  backgroundColor: active ? ModeColors[m] : 'transparent',
                  color: active ? '#fff' : scheme.textMuted,
                }}
              >
                {m === 'spent' ? 'Spent' : 'Earned'}
              </button>
            );
          })}
        </div>

        <AmountInput digits={amountDigits} onChangeDigits={setAmountDigits} style={{ color: scheme.text }} />

        {isGoalTx ? (
          <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-md)', backgroundColor: scheme.surface, color: scheme.text }}>{effectiveTitle}</div>
        ) : (
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What's it for?"
            style={{ padding: '10px 12px', borderRadius: 'var(--radius-md)', border: `1px solid ${scheme.border}`, backgroundColor: scheme.surface, color: scheme.text }}
          />
        )}

        <div>
          <label style={{ display: 'block', fontSize: 13, color: scheme.textMuted, marginBottom: 6 }}>Date</label>
          <DatePicker value={date} onChange={setDate} />
        </div>

        {!isGoalTx && (
          <div>
            <label style={{ display: 'block', fontSize: 13, color: scheme.text, marginBottom: 8 }}>Category</label>
            <CategoryDropdown categories={sortedCategories} value={categoryId} onChange={setCategoryId} style={{ width: '100%' }} />
            {originalCategory && categoryId !== transaction.categoryId && (
              <div style={{ fontSize: 12, color: scheme.textMuted, marginTop: 6 }}>Previously: {originalCategory.name}</div>
            )}
          </div>
        )}

        <button
          onClick={handleSaveOnly}
          disabled={!canSubmit}
          className="app-pressable"
          style={{
            padding: '14px 0',
            borderRadius: 'var(--radius-pill)',
            border: 'none',
            fontSize: 16,
            fontWeight: 600,
            color: '#fff',
            cursor: canSubmit ? 'pointer' : 'default',
            backgroundColor: canSubmit ? scheme.lineChart : Palette.submitDisabled,
          }}
        >
          {isSeries ? 'Save only this' : 'Save'}
        </button>

        {isSeries && (
          <button
            onClick={handleSaveAndFuture}
            disabled={!canSubmit}
            className="app-pressable"
            style={{ padding: '12px 0', borderRadius: 'var(--radius-pill)', border: `1px solid ${scheme.border}`, backgroundColor: 'transparent', color: scheme.text, fontWeight: 600, cursor: canSubmit ? 'pointer' : 'default' }}
          >
            Save this &amp; future occurrences
          </button>
        )}

        {isSeries && (
          <button
            onClick={handleSaveAll}
            disabled={!canSubmit}
            className="app-pressable"
            style={{ padding: '12px 0', borderRadius: 'var(--radius-pill)', border: `1px solid ${scheme.border}`, backgroundColor: 'transparent', color: scheme.text, fontWeight: 600, cursor: canSubmit ? 'pointer' : 'default' }}
          >
            Save all occurrences ({seriesInfo?.count})
          </button>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: `1px solid ${scheme.border}`, paddingTop: 14 }}>
          <button onClick={handleDeleteOnly} className="app-pressable" style={{ background: 'none', border: 'none', color: Palette.spent, cursor: 'pointer', textAlign: 'left', padding: '6px 0' }}>
            Delete just this occurrence
          </button>
          {isSeries && (
            <>
              <button onClick={handleDeleteAndFuture} className="app-pressable" style={{ background: 'none', border: 'none', color: Palette.spent, cursor: 'pointer', textAlign: 'left', padding: '6px 0' }}>
                Delete this &amp; all future occurrences
              </button>
              <button onClick={handleDeleteEntireSeries} className="app-pressable" style={{ background: 'none', border: 'none', color: Palette.spent, cursor: 'pointer', textAlign: 'left', padding: '6px 0' }}>
                Delete all occurrences ({seriesInfo?.count})
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

function formatSeriesDate(date: Date): string {
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
