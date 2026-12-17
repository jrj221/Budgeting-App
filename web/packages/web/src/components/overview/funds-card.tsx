import { computeFundBalanceCents, formatCentsDisplay, Palette } from '@budget/shared';
import { useMemo, useState } from 'react';
import { IoAddCircleOutline, IoCloseCircleOutline } from 'react-icons/io5';
import { useAppTheme } from '../../contexts/theme-context';
import { useCategories } from '../../contexts/categories-context';
import { useTransactions } from '../../contexts/transactions-context';
import { AmountInput } from '../amount-input';
import { CategoryIcon } from '../category-icon';
import { Card } from '../ui/card';
import { AnimatedCollapse } from '../ui/animated-collapse';

/**
 * Funds: money already in your account that you've set aside — that you want to keep separate.
 * They don't reset. Spend from one by picking it as a transaction's category; manage them with Edit.
 */
export function FundsCard({ onOpenEditor, style }: { onOpenEditor: () => void; style?: React.CSSProperties }) {
  const { scheme } = useAppTheme();
  const { categories, updateCategory } = useCategories();
  const { transactions } = useTransactions();

  const [addingId, setAddingId] = useState<string | null>(null);
  const [addDigits, setAddDigits] = useState('');

  const confirmDeposit = (id: string, current: number) => {
    const cents = parseInt(addDigits || '0', 10);
    if (cents > 0) updateCategory(id, { fundDepositedCents: current + cents });
    setAddDigits('');
    setAddingId(null);
  };

  const funds = useMemo(
    () =>
      categories
        .filter((c) => c.isFund)
        .map((cat) => ({ cat, balance: computeFundBalanceCents(transactions, cat) })),
    [categories, transactions],
  );

  return (
    <Card className="app-slide-up" style={{ display: 'flex', flexDirection: 'column', ...style }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ fontWeight: 700, color: scheme.text, fontSize: 15 }}>Funds</div>
        <button
          onClick={onOpenEditor}
          className="app-pressable"
          style={{ background: 'none', border: 'none', color: scheme.lineChart, fontSize: 15, fontWeight: 600, cursor: 'pointer', padding: '2px 4px' }}
        >
          Edit
        </button>
      </div>

      {funds.length === 0 ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px 0' }}>
          <span style={{ color: scheme.textMuted, fontSize: 13, textAlign: 'center' }}>
            Tap Edit to set money aside for specific use
          </span>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {funds.map(({ cat, balance }) => {
            const open = addingId === cat.id;
            return (
              <div key={cat.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 15,
                      backgroundColor: cat.color + '22',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <CategoryIcon name={cat.icon} size={13} color={cat.color} />
                  </div>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, color: scheme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {cat.name}
                  </span>
                  <span style={{ fontSize: 16, fontWeight: 700, color: balance < 0 ? Palette.spent : scheme.text }}>
                    {balance < 0 ? `-${formatCentsDisplay(-balance)}` : formatCentsDisplay(balance)}
                  </span>
                  <button
                    onClick={() => {
                      setAddDigits('');
                      setAddingId(open ? null : cat.id);
                    }}
                    aria-label={open ? 'Cancel adding funds' : `Add funds to ${cat.name}`}
                    className="app-pressable"
                    style={{ background: 'none', border: 'none', color: scheme.lineChart, cursor: 'pointer', display: 'flex', padding: 2 }}
                  >
                    {open ? <IoCloseCircleOutline size={24} /> : <IoAddCircleOutline size={24} />}
                  </button>
                </div>
                <AnimatedCollapse expanded={open}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', paddingTop: 2 }}>
                    <div style={{ flex: 1, backgroundColor: scheme.toggleTrack, borderRadius: 12, padding: '6px 14px' }}>
                      {open && (
                        <AmountInput
                          digits={addDigits}
                          onChangeDigits={setAddDigits}
                          size={22}
                          focusedColor={scheme.lineChart}
                          style={{ color: scheme.text }}
                          autoFocus
                        />
                      )}
                    </div>
                    <button
                      onClick={() => confirmDeposit(cat.id, cat.fundDepositedCents ?? 0)}
                      className="app-pressable"
                      style={{ backgroundColor: scheme.lineChart, color: '#fff', border: 'none', borderRadius: 999, padding: '11px 18px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Add funds
                    </button>
                  </div>
                </AnimatedCollapse>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
