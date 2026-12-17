import { IoCheckmark } from 'react-icons/io5';
import { useAppTheme } from '../../contexts/theme-context';

/**
 * A themed checkbox, replacing the native <input type="checkbox"> for its unfilled state.
 * `accentColor` only recolors the *checked* fill — the unchecked box border/background is
 * drawn by the OS/browser (following `color-scheme`), which reads fine in dark themes (native
 * dark checkbox styling) but low-contrast in light ones. Rendering the box ourselves keeps it
 * consistent with the current color scheme either way.
 */
export function Checkbox({
  checked,
  onChange,
  size = 15,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  size?: number;
}) {
  const { scheme } = useAppTheme();
  return (
    <span
      role="checkbox"
      aria-checked={checked}
      tabIndex={0}
      onClick={(e) => {
        // Checkbox rows are commonly wrapped in a click-to-toggle label/row (see History's
        // filter card, Settings' preference row) — stopping propagation here means that
        // wrapper's own onClick doesn't fire a second, cancelling toggle on top of this one.
        e.stopPropagation();
        onChange(!checked);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onChange(!checked);
        }
      }}
      style={{
        flexShrink: 0,
        width: size,
        height: size,
        borderRadius: 4,
        border: `1.5px solid ${checked ? scheme.lineChart : scheme.border}`,
        backgroundColor: checked ? scheme.lineChart : scheme.surface,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        boxSizing: 'border-box',
      }}
    >
      {checked && <IoCheckmark size={size - 3} color="#fff" />}
    </span>
  );
}
