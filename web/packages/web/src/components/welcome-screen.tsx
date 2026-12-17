import { formatAmountDisplay, Palette, sanitizeAmountDigits, type Transaction } from '@budget/shared';
import { useRef, useState } from 'react';
import { IoWalletOutline } from 'react-icons/io5';
import { useNavigate } from 'react-router-dom';
import { useOnboarding } from '../contexts/onboarding-context';
import { useAppTheme } from '../contexts/theme-context';
import { useTransactions } from '../contexts/transactions-context';
import { useBudgetCardView } from '../hooks/use-budget-card-view';
import { BudgetEditorSheet } from './overview/budget-editor-sheet';
import { ModalInsetProvider } from './ui/modal';

const FEATURES = [
  {
    title: 'Track what you spent or earned',
    body: 'Log a transaction in seconds — enter an amount, pick a category, set the date.',
  },
  {
    title: 'Schedule recurring transactions',
    body: 'Rent, paychecks, subscriptions — allow yourself to see the forecast ahead.',
  },
  {
    title: 'See where your money is going',
    body: 'Charts to see your spending by category and a projected balance graph for the future.',
  },
];

export function WelcomeScreen() {
  const { addTransactions } = useTransactions();
  const { markWelcomeSeen } = useOnboarding();
  const { scheme } = useAppTheme();
  const [budgetEditorOpen, setBudgetEditorOpen] = useState(false);
  const [budgetCardView, setBudgetCardView] = useBudgetCardView();
  const navigate = useNavigate();

  const [amountDigits, setAmountDigits] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const canStart = parseInt(amountDigits || '0', 10) > 0;

  const submit = () => {
    const cents = parseInt(amountDigits || '0', 10);
    if (cents > 0) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(12, 0, 0, 0);
      const startingTx: Transaction = {
        id: `tx-starting-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        seriesId: null,
        mode: 'earned',
        amountCents: cents,
        title: 'Starting balance',
        date: yesterday.toISOString(),
        categoryId: null,
      };
      addTransactions([startingTx]);
    }
    markWelcomeSeen();
    navigate('/', { replace: true });
  };

  return (
    <div
      style={{
        minHeight: '100svh',
        backgroundColor: scheme.background,
        color: scheme.text,
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div style={{ maxWidth: 480, width: '100%', padding: '32px 20px 40px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div>
          <h1 style={{ fontSize: 26, margin: '0 0 6px' }}>Welcome to Money &amp; Me</h1>
          <p style={{ color: scheme.textMuted, margin: 0 }}>Let&apos;s get you set up.</p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {FEATURES.map((f) => (
            <div key={f.title} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <strong>{f.title}</strong>
              <span style={{ color: scheme.textMuted, fontSize: 14 }}>{f.body}</span>
            </div>
          ))}
        </div>

        <div style={{ backgroundColor: scheme.cardBackground, borderRadius: 16, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ color: scheme.textMuted, fontSize: 13, fontWeight: 600 }}>Set a budget (optional)</span>
          <span style={{ color: scheme.textMuted, fontSize: 12 }}>
            Pick how much you want to spend per category each week. You can also do this later from Home.
          </span>
          <button
            onClick={() => setBudgetEditorOpen(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '12px 0',
              borderRadius: 12,
              border: `1px solid ${Palette.brand}`,
              backgroundColor: 'transparent',
              color: Palette.brand,
              fontSize: 15,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <IoWalletOutline size={18} />
            Open budget editor
          </button>
        </div>

        <div style={{ backgroundColor: scheme.cardBackground, borderRadius: 16, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ color: scheme.textMuted, fontSize: 13, fontWeight: 600 }}>Starting balance</span>
          <button
            onClick={() => inputRef.current?.focus()}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              textAlign: 'left',
              cursor: 'text',
              fontSize: 32,
              fontWeight: 700,
              color: amountDigits ? scheme.text : Palette.amountPlaceholder,
            }}
          >
            {formatAmountDisplay(amountDigits)}
          </button>
          <input
            ref={inputRef}
            value={amountDigits}
            onChange={(e) => setAmountDigits(sanitizeAmountDigits(e.target.value))}
            inputMode="numeric"
            maxLength={9}
            style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
          />
          <span style={{ color: scheme.textMuted, fontSize: 12 }}>
            Tap the amount to enter what you have on hand. We&apos;ll log it as an earned transaction so
            projections start from the right number.
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
          <button
            onClick={() => canStart && submit()}
            disabled={!canStart}
            style={{
              width: '100%',
              padding: '14px 0',
              borderRadius: 999,
              border: 'none',
              backgroundColor: canStart ? Palette.brand : Palette.submitDisabled,
              color: '#fff',
              fontSize: 16,
              fontWeight: 600,
              cursor: canStart ? 'pointer' : 'default',
            }}
          >
            Get started
          </button>
          <button
            onClick={submit}
            style={{ background: 'none', border: 'none', color: scheme.textMuted, fontSize: 14, cursor: 'pointer', padding: 6 }}
          >
            Skip — I&apos;ll set this up later
          </button>
        </div>
      </div>

      <ModalInsetProvider value={0}>
        <BudgetEditorSheet
          visible={budgetEditorOpen}
          onClose={() => setBudgetEditorOpen(false)}
          view={budgetCardView}
          onViewChange={setBudgetCardView}
        />
      </ModalInsetProvider>
    </div>
  );
}
