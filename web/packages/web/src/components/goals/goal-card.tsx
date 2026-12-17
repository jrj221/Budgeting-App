import { computeGoalProgress, formatCentsDisplay, paleColor, Palette, weeksSince, type Goal } from '@budget/shared';
import { useState, type ReactNode } from 'react';
import { IoCreateOutline, IoTrashOutline } from 'react-icons/io5';
import { AmountInput } from '../amount-input';
import { CategoryIcon } from '../category-icon';
import { useAppTheme } from '../../contexts/theme-context';
import { useGoals } from '../../contexts/goals-context';
import { useTransactions } from '../../contexts/transactions-context';
import { Card } from '../ui/card';
import { useDialog } from '../ui/confirm-dialog';
import { Modal } from '../ui/modal';

/** White or near-black text, whichever reads better on the given hex background. */
function readableOn(hex: string): string {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) return '#fff';
  const n = parseInt(m[1], 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.68 ? '#11181C' : '#fff';
}

export function GoalCard({ goal, color, icon, onEdit }: { goal: Goal; color: string; icon: string; onEdit: () => void }) {
  const { transactions } = useTransactions();
  const { contributeToGoal, withdrawFromGoal, deleteGoal, completeGoal } = useGoals();
  const { scheme } = useAppTheme();
  const { confirm } = useDialog();

  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const pastTransactions = transactions.filter((tx) => new Date(tx.date) <= endOfToday);
  const progress = computeGoalProgress(pastTransactions, goal.categoryId, goal.targetCents);
  const elapsed = weeksSince(goal.createdAt);
  const completedWeeks = Math.floor(elapsed);
  const expectedNet = goal.weeklyContributionCents * completedWeeks;
  const isComplete = progress.netCents >= goal.targetCents && goal.targetCents > 0;
  const onPace = progress.netCents >= expectedNet;

  const futureCents = transactions
    .filter((tx) => tx.categoryId === goal.categoryId && tx.mode === 'spent' && new Date(tx.date) > endOfToday)
    .reduce((sum, tx) => sum + tx.amountCents, 0);
  const actualFraction = goal.targetCents > 0 ? Math.min(1, Math.max(0, progress.netCents) / goal.targetCents) : 0;
  const plannedFraction = goal.targetCents > 0 ? Math.min(1 - actualFraction, futureCents / goal.targetCents) : 0;

  const remainingTargetCents = Math.max(0, goal.targetCents - progress.netCents);
  const remainingWeeks = Math.max(0, goal.weeksTarget - completedWeeks);
  const weeksAtPlannedRate =
    goal.weeklyContributionCents > 0 ? Math.ceil(remainingTargetCents / goal.weeklyContributionCents) : 0;

  // The plan always re-derives from what is left, so contributing lowers the weekly amount:
  //  - deadline goals: remaining amount spread over the weeks left until the deadline,
  //  - weekly-amount goals: same while on pace; if behind, the weekly amount stays put and the
  //    number of weeks stretches instead.
  let shownWeekly = goal.weeklyContributionCents;
  let shownWeeks = remainingWeeks;
  if (goal.creationMode === 'fromWeeks') {
    shownWeekly = remainingWeeks > 0 ? Math.ceil(remainingTargetCents / remainingWeeks) : remainingTargetCents;
  } else if (onPace && remainingWeeks > 0) {
    shownWeekly = Math.min(goal.weeklyContributionCents, Math.ceil(remainingTargetCents / remainingWeeks));
  } else {
    shownWeeks = weeksAtPlannedRate;
  }

  const weeklyLabel =
    goal.creationMode === 'noLimit'
      ? 'No deadline — contribute whenever you like.'
      : `Save ${formatCentsDisplay(shownWeekly)} weekly. ${shownWeeks} week${shownWeeks === 1 ? '' : 's'} remaining.`;

  let completeLabel: string | null = null;
  if (isComplete) {
    const overCents = Math.max(0, progress.netCents - goal.targetCents);
    completeLabel =
      overCents > 0
        ? `${formatCentsDisplay(overCents)} above goal · Goal reached — nice work.`
        : 'Goal reached — nice work.';
  } else if (goal.targetCents <= 0) {
    completeLabel = 'Set a target to start tracking progress.';
  }

  const onColor = readableOn(color);

  const [contributeOpen, setContributeOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [amountDigits, setAmountDigits] = useState('');

  const closeSheets = () => {
    setContributeOpen(false);
    setWithdrawOpen(false);
    setAmountDigits('');
  };

  const refundCents = Math.max(0, progress.netCents);

  const onDelete = async () => {
    const choice = await confirm({
      title: 'Delete this goal?',
      message:
        refundCents > 0
          ? `The ${formatCentsDisplay(refundCents)} you've saved will be returned to your balance as income, and the category will be removed.`
          : 'Removes the goal and its category. There is nothing currently saved to return.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (choice === 'confirm') deleteGoal(goal.id);
  };

  const onComplete = async () => {
    const choice = await confirm({
      title: 'Complete this goal?',
      message: `This marks "${goal.name}" as done. The ${formatCentsDisplay(refundCents)} saved stays in your goal — it won't be returned to your balance.`,
      confirmLabel: 'Complete',
    });
    if (choice === 'confirm') completeGoal(goal.id);
  };

  return (
    <Card hoverable padding="lg" className="app-slide-up" style={{ display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '14px 20px',
          backgroundColor: color,
          color: onColor,
        }}
      >
        <CategoryIcon name={icon} size={18} color={onColor} />
        <div style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 17, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {goal.name}
        </div>
        <button
          onClick={onEdit}
          aria-label={`Edit ${goal.name}`}
          title="Edit goal"
          className="app-pressable"
          style={{ background: 'none', border: 'none', color: onColor, cursor: 'pointer', display: 'flex', padding: 4 }}
        >
          <IoCreateOutline size={19} />
        </button>
        <button
          onClick={onDelete}
          aria-label={`Delete ${goal.name}`}
          title="Delete goal"
          className="app-pressable"
          style={{ background: 'none', border: 'none', color: onColor, cursor: 'pointer', display: 'flex', padding: 4 }}
        >
          <IoTrashOutline size={19} />
        </button>
      </div>

      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
        <span style={{ fontSize: 26, fontWeight: 700, color: scheme.text }}>{formatCentsDisplay(Math.max(0, progress.netCents))}</span>
        <span style={{ fontSize: 14, color: scheme.textMuted }}>of {formatCentsDisplay(goal.targetCents)}</span>
      </div>

      {!isComplete && <div style={{ fontSize: 13, color: scheme.textMuted, marginBottom: 12 }}>{weeklyLabel}</div>}

      <div style={{ position: 'relative', height: 12, borderRadius: 6, backgroundColor: paleColor(color), overflow: 'hidden', marginBottom: 10 }}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: `${actualFraction * 100}%`,
            backgroundColor: color,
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
            backgroundImage: `repeating-linear-gradient(45deg, ${color} 0, ${color} 3px, ${paleColor(color)} 3px, ${paleColor(color)} 7px)`,
            transition: 'left var(--duration-slow) var(--ease-out), width var(--duration-slow) var(--ease-out)',
          }}
        />
      </div>

      {completeLabel && (
        <div style={{ fontSize: 12, fontWeight: 600, color: isComplete ? Palette.earned : scheme.textMuted, marginBottom: 10 }}>
          {completeLabel}
        </div>
      )}

      <GoalLegend color={color} scheme={scheme} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 'auto', paddingTop: 18 }}>
        {isComplete && (
          <button
            onClick={onComplete}
            className="app-pressable"
            style={{ padding: '11px 0', borderRadius: 'var(--radius-md)', border: 'none', backgroundColor: Palette.earned, color: '#fff', fontWeight: 600, cursor: 'pointer' }}
          >
            Complete Goal
          </button>
        )}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={() => setContributeOpen(true)}
            className="app-pressable"
            style={{ flex: 1, padding: '11px 0', borderRadius: 'var(--radius-md)', border: 'none', backgroundColor: scheme.lineChart, color: '#fff', fontWeight: 600, cursor: 'pointer' }}
          >
            + Contribute
          </button>
          <button
            onClick={() => setWithdrawOpen(true)}
            className="app-pressable"
            style={{ flex: 1, padding: '11px 0', borderRadius: 'var(--radius-md)', border: `1px solid ${scheme.border}`, backgroundColor: scheme.surface, color: scheme.text, fontWeight: 600, cursor: 'pointer' }}
          >
            − Withdraw
          </button>
        </div>
      </div>
      </div>

      <Modal
        visible={contributeOpen || withdrawOpen}
        onClose={closeSheets}
        maxWidth={360}
        title={contributeOpen ? `Contribute to ${goal.name}` : `Withdraw from ${goal.name}`}
      >
        <div>
          <AmountInput digits={amountDigits} onChangeDigits={setAmountDigits} style={{ color: scheme.text }} autoFocus />
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button
              onClick={() => {
                const cents = parseInt(amountDigits || '0', 10);
                if (cents > 0) {
                  if (contributeOpen) contributeToGoal(goal.id, cents);
                  else withdrawFromGoal(goal.id, cents);
                }
                closeSheets();
              }}
              className="app-pressable"
              style={{ flex: 1, padding: '10px 0', borderRadius: 'var(--radius-md)', border: 'none', backgroundColor: scheme.lineChart, color: '#fff', fontWeight: 600, cursor: 'pointer' }}
            >
              Confirm
            </button>
            <button
              onClick={closeSheets}
              className="app-pressable"
              style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', border: `1px solid ${scheme.border}`, backgroundColor: 'transparent', color: scheme.textMuted, cursor: 'pointer' }}
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>
    </Card>
  );
}

function GoalLegend({ color, scheme }: { color: string; scheme: { textMuted: string } }) {
  return (
    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
      <LegendItem swatch={<div style={{ width: 16, height: 10, borderRadius: 3, backgroundColor: color }} />} label="Saved" scheme={scheme} />
      <LegendItem
        swatch={
          <div
            style={{
              width: 16,
              height: 10,
              borderRadius: 3,
              backgroundImage: `repeating-linear-gradient(45deg, ${color} 0, ${color} 2px, transparent 2px, transparent 5px)`,
              opacity: 0.6,
            }}
          />
        }
        label="Planned"
        scheme={scheme}
      />
    </div>
  );
}

function LegendItem({ swatch, label, scheme }: { swatch: ReactNode; label: string; scheme: { textMuted: string } }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      {swatch}
      <span style={{ fontSize: 11, color: scheme.textMuted }}>{label}</span>
    </div>
  );
}
