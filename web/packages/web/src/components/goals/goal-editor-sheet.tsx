import {
  CategoryColorPalette,
  computeGoalDerived,
  formatCentsDisplay,
  Palette,
  pickNextCategoryColor,
  type Goal,
  type GoalCreationMode,
} from '@budget/shared';
import { useEffect, useState } from 'react';
import { AmountInput } from '../amount-input';
import { CategoryIcon } from '../category-icon';
import { useAppTheme } from '../../contexts/theme-context';
import { useCategories } from '../../contexts/categories-context';
import { useGoals } from '../../contexts/goals-context';
import { Modal } from '../ui/modal';

type GoalEditorSheetProps = {
  visible: boolean;
  goal?: Goal | null;
  onClose: () => void;
};

export function GoalEditorSheet({ visible, goal, onClose }: GoalEditorSheetProps) {
  const { scheme } = useAppTheme();
  const { categories, getCategory } = useCategories();
  const { addGoal, updateGoal } = useGoals();
  const isEditing = goal != null;

  const existingColors = categories.map((c) => c.color);
  const [name, setName] = useState('');
  const [color, setColor] = useState('');
  const [icon, setIcon] = useState('flag');
  const [targetDigits, setTargetDigits] = useState('');
  const [mode, setMode] = useState<GoalCreationMode>('fromWeeks');
  const [weeksDraft, setWeeksDraft] = useState('12');
  const [weeklyDollarsDraft, setWeeklyDollarsDraft] = useState('20');

  useEffect(() => {
    if (!visible) return;
    if (goal) {
      const cat = getCategory(goal.categoryId);
      setName(goal.name);
      setColor(cat?.color ?? '#006199');
      setIcon(cat?.icon ?? 'flag');
      setTargetDigits(String(goal.targetCents));
      setMode(goal.creationMode);
      setWeeksDraft(String(goal.weeksTarget));
      setWeeklyDollarsDraft(String(Math.round(goal.weeklyContributionCents / 100)));
    } else {
      setName('');
      setColor(pickNextCategoryColor(existingColors.length ? existingColors : CategoryColorPalette.slice()));
      setIcon('flag');
      setTargetDigits('');
      setMode('fromWeeks');
      setWeeksDraft('12');
      setWeeklyDollarsDraft('20');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, goal]);

  if (!visible) return null;

  const targetCents = parseInt(targetDigits || '0', 10);
  const weeksValue = parseInt(weeksDraft || '0', 10);
  const weeklyCentsValue = parseInt(weeklyDollarsDraft || '0', 10) * 100;
  const derived = computeGoalDerived({
    name,
    color,
    targetCents,
    mode,
    weeklyContributionCents: weeklyCentsValue,
    weeksTarget: weeksValue,
  });
  const canSave =
    name.trim().length > 0 &&
    targetCents > 0 &&
    (mode === 'noLimit' || (derived.weeks > 0 && derived.weeklyCents > 0));

  const handleSave = () => {
    if (!canSave) return;
    const draft = {
      name,
      color,
      icon,
      targetCents,
      mode,
      weeklyContributionCents: weeklyCentsValue,
      weeksTarget: weeksValue,
    };
    const result = isEditing ? updateGoal(goal!.id, draft) : addGoal(draft);
    if (result) onClose();
  };

  return (
    <Modal visible={visible} onClose={onClose} maxWidth={480} title={isEditing ? 'Edit goal' : 'New goal'}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 'var(--radius-sm)',
              backgroundColor: color + '22',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              transition: 'background-color var(--duration-base) var(--ease-out)',
            }}
          >
            <CategoryIcon name={icon} size={16} color={color} />
          </div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Goal name (e.g. New laptop)"
            style={{
              flex: 1,
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              border: `1px solid ${scheme.border}`,
              backgroundColor: scheme.surface,
              color: scheme.text,
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {CategoryColorPalette.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className="app-pressable"
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                backgroundColor: c,
                border: c === color ? `2px solid ${scheme.text}` : 'none',
                cursor: 'pointer',
              }}
            />
          ))}
        </div>

        <div>
          <label style={{ display: 'block', fontSize: 13, color: scheme.textMuted, marginBottom: 6 }}>Target amount</label>
          <AmountInput digits={targetDigits} onChangeDigits={setTargetDigits} style={{ color: scheme.text }} />
        </div>

        <div style={{ display: 'flex', backgroundColor: scheme.toggleTrack, borderRadius: 'var(--radius-md)', padding: 3 }}>
          {(
            [
              { id: 'fromWeeks', label: 'Set a deadline' },
              { id: 'fromWeekly', label: 'Set a weekly amount' },
              { id: 'noLimit', label: 'No time limit' },
            ] as { id: GoalCreationMode; label: string }[]
          ).map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => setMode(opt.id)}
                className="app-pressable"
                style={{
                  flex: 1,
                  padding: '8px 0',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: active ? 700 : 500,
                  backgroundColor: active ? scheme.background : 'transparent',
                  color: active ? scheme.text : scheme.textMuted,
                  boxShadow: active ? 'var(--shadow-sm)' : 'none',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {mode === 'fromWeeks' ? (
          <div className="app-fade-in">
            <label style={{ display: 'block', fontSize: 13, color: scheme.textMuted, marginBottom: 6 }}>
              Weeks until I want it
            </label>
            <input
              type="number"
              min={1}
              value={weeksDraft}
              onChange={(e) => setWeeksDraft(e.target.value.replace(/\D/g, ''))}
              style={{ width: 100, padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: `1px solid ${scheme.border}`, backgroundColor: scheme.surface, color: scheme.text }}
            />
            <div style={{ backgroundColor: scheme.surface, borderRadius: 'var(--radius-md)', padding: 12, marginTop: 10 }}>
              <div style={{ fontSize: 12, color: scheme.textMuted }}>You&apos;ll need to save</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: scheme.text }}>
                {formatCentsDisplay(derived.weeklyCents)} / week
              </div>
            </div>
          </div>
        ) : mode === 'fromWeekly' ? (
          <div className="app-fade-in">
            <label style={{ display: 'block', fontSize: 13, color: scheme.textMuted, marginBottom: 6 }}>
              Weekly contribution
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ color: scheme.textMuted }}>$</span>
              <input
                type="number"
                min={0}
                value={weeklyDollarsDraft}
                onChange={(e) => setWeeklyDollarsDraft(e.target.value.replace(/\D/g, ''))}
                style={{ width: 100, padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: `1px solid ${scheme.border}`, backgroundColor: scheme.surface, color: scheme.text }}
              />
              <span style={{ color: scheme.textMuted }}>/ week</span>
            </div>
            <div style={{ backgroundColor: scheme.surface, borderRadius: 'var(--radius-md)', padding: 12, marginTop: 10 }}>
              <div style={{ fontSize: 12, color: scheme.textMuted }}>You&apos;ll hit your target in</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: scheme.text }}>{derived.weeks} weeks</div>
            </div>
          </div>
        ) : (
          <div className="app-fade-in">
            <div style={{ backgroundColor: scheme.surface, borderRadius: 'var(--radius-md)', padding: 12, fontSize: 13, color: scheme.textMuted }}>
              No deadline or weekly amount — contribute whenever you like. Progress tracks toward your target with no
              expected pace.
            </div>
          </div>
        )}

        <button
          onClick={handleSave}
          disabled={!canSave}
          className="app-pressable"
          style={{
            padding: '14px 0',
            borderRadius: 'var(--radius-pill)',
            border: 'none',
            fontSize: 16,
            fontWeight: 600,
            color: '#fff',
            cursor: canSave ? 'pointer' : 'default',
            backgroundColor: canSave ? scheme.lineChart : Palette.submitDisabled,
          }}
        >
          {isEditing ? 'Save changes' : 'Create goal'}
        </button>
      </div>
    </Modal>
  );
}
