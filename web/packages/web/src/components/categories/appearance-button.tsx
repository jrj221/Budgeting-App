import type { CSSProperties } from 'react';
import { CategoryIcon } from '../category-icon';

/** Tinted square showing a category's icon; clicking it opens the shared icon + colour picker. */
export function AppearanceButton({
  icon,
  color,
  onClick,
  size = 34,
  style,
}: {
  icon: string;
  color: string;
  onClick: () => void;
  size?: number;
  style?: CSSProperties;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Change icon and color"
      title="Change icon and color"
      className="app-pressable"
      style={{
        width: size,
        height: size,
        borderRadius: 'var(--radius-sm)',
        border: 'none',
        backgroundColor: color + '22',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        cursor: 'pointer',
        ...style,
      }}
    >
      <CategoryIcon name={icon} size={Math.round(size * 0.42)} color={color} />
    </button>
  );
}
