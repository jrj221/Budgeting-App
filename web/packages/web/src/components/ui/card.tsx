import type { CSSProperties, ReactNode } from 'react';
import { useAppTheme } from '../../contexts/theme-context';

type CardPadding = 'sm' | 'md' | 'lg';

const PADDING: Record<CardPadding, number> = { sm: 16, md: 20, lg: 24 };

export function Card({
  children,
  padding = 'md',
  style,
  hoverable = false,
  className = '',
}: {
  children: ReactNode;
  padding?: CardPadding;
  style?: CSSProperties;
  hoverable?: boolean;
  className?: string;
}) {
  const { scheme } = useAppTheme();

  return (
    <div
      className={`app-card${hoverable ? ' app-card-hoverable' : ''} ${className}`.trim()}
      style={{
        backgroundColor: scheme.cardBackground,
        border: `1px solid ${scheme.border}`,
        borderRadius: 'var(--radius-lg)',
        padding: PADDING[padding],
        boxShadow: 'var(--shadow-sm)',
        ...style,
      }}
    >
      {children}
    </div>
  );
}
