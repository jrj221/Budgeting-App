import { useAppTheme } from '../../contexts/theme-context';

const W = 46;
const H = 28;
const KNOB = 22;
const PAD = 3;

/** App-styled on/off pill, tinted with the colour scheme. */
export function TogglePill({
  value,
  onValueChange,
  ariaLabel,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  ariaLabel?: string;
}) {
  const { scheme } = useAppTheme();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={ariaLabel}
      onClick={() => onValueChange(!value)}
      style={{
        width: W,
        height: H,
        borderRadius: H / 2,
        padding: PAD,
        border: 'none',
        cursor: 'pointer',
        flexShrink: 0,
        backgroundColor: value ? scheme.lineChart : scheme.border,
        transition: 'background-color 180ms ease-out',
        display: 'flex',
        alignItems: 'center',
      }}
    >
      <span
        style={{
          width: KNOB,
          height: KNOB,
          borderRadius: KNOB / 2,
          backgroundColor: '#fff',
          boxShadow: '0 1px 2px rgba(0,0,0,0.25)',
          transform: `translateX(${value ? W - KNOB - PAD * 2 : 0}px)`,
          transition: 'transform 180ms ease-out',
        }}
      />
    </button>
  );
}
