import type { ReactNode } from 'react';

/**
 * Height/opacity collapse that slides open and closed (CSS grid 0fr <-> 1fr), so toggled
 * sections ease in instead of popping. Children stay mounted while collapsed.
 */
export function AnimatedCollapse({
  expanded,
  children,
  duration = 240,
}: {
  expanded: boolean;
  children: ReactNode;
  duration?: number;
}) {
  return (
    <div
      aria-hidden={!expanded}
      style={{
        display: 'grid',
        gridTemplateRows: expanded ? '1fr' : '0fr',
        opacity: expanded ? 1 : 0,
        transition: `grid-template-rows ${duration}ms ease-out, opacity ${duration}ms ease-out`,
      }}
    >
      <div style={{ overflow: 'hidden', minHeight: 0, pointerEvents: expanded ? 'auto' : 'none' }}>{children}</div>
    </div>
  );
}
