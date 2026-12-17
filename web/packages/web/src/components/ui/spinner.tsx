import { useAppTheme } from '../../contexts/theme-context';

/**
 * A small inline loading spinner for buttons/rows doing a long-running action (account
 * deletion, budget create/delete, invite accept/decline, etc.) — gives visible feedback that
 * something is happening before the UI updates or the element disappears, instead of the
 * click just looking like it did nothing until the result lands.
 */
export function Spinner({ size = 14, color }: { size?: number; color?: string }) {
  const { scheme } = useAppTheme();
  const resolvedColor = color ?? scheme.textMuted;
  return (
    <span
      aria-hidden
      style={{
        display: 'inline-block',
        width: size,
        height: size,
        borderRadius: '50%',
        border: `2px solid ${resolvedColor}33`,
        borderTopColor: resolvedColor,
        animation: 'app-spin 0.7s linear infinite',
        flexShrink: 0,
        boxSizing: 'border-box',
      }}
    />
  );
}
