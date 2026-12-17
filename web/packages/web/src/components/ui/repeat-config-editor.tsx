import { formatRepeatSummary, type RepeatConfig, type RepeatPeriod } from '@budget/shared';
import { useAppTheme } from '../../contexts/theme-context';
import { DatePicker } from './date-picker';
import { Dropdown } from './dropdown';
import { NumberField } from './number-field';

/**
 * The "every N weeks/months, until/for/indefinitely" controls, shared between Add Transaction
 * (building a new series) and Edit Transaction (changing an existing series' pattern) so the
 * two don't drift out of sync.
 */
export function RepeatConfigEditor({
  repeat,
  onChange,
}: {
  repeat: RepeatConfig;
  onChange: (next: RepeatConfig) => void;
}) {
  const { scheme } = useAppTheme();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <span style={{ fontSize: 13, color: scheme.textMuted }}>Every</span>
        <NumberField min={1} value={repeat.every} onCommit={(every) => onChange({ ...repeat, every })} />
        <Dropdown
          value={repeat.period}
          onChange={(v) => onChange({ ...repeat, period: v as RepeatPeriod })}
          options={[
            { value: 'weeks', label: 'week(s)' },
            { value: 'months', label: 'month(s)' },
          ]}
          minWidth={100}
        />
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, color: scheme.textMuted }}>
          <input type="radio" checked={repeat.endMode === 'date'} onChange={() => onChange({ ...repeat, endMode: 'date' })} />
          Until
        </label>
        {repeat.endMode === 'date' && (
          <DatePicker value={repeat.endDate} onChange={(d) => onChange({ ...repeat, endDate: d })} />
        )}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, color: scheme.textMuted }}>
          <input type="radio" checked={repeat.endMode === 'count'} onChange={() => onChange({ ...repeat, endMode: 'count' })} />
          For
        </label>
        {repeat.endMode === 'count' && (
          <>
            <NumberField min={1} value={repeat.count} onCommit={(count) => onChange({ ...repeat, count })} />
            <span style={{ fontSize: 13, color: scheme.textMuted }}>{repeat.period}</span>
          </>
        )}
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, color: scheme.textMuted }}>
        <input type="radio" checked={repeat.endMode === 'indefinite'} onChange={() => onChange({ ...repeat, endMode: 'indefinite' })} />
        Indefinitely
      </label>
      <div style={{ fontSize: 12, color: scheme.textMuted }}>{formatRepeatSummary(repeat)}</div>
    </div>
  );
}
