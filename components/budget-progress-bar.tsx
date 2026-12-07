import { useState } from 'react';
import { LayoutChangeEvent, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Line, Rect } from 'react-native-svg';

type BudgetProgressBarProps = {
  color: string;
  /** Pale background tint (typically the category color blended with white). */
  backgroundColor: string;
  /** 0..1 fraction of the bar filled by actual spending. */
  actualFraction: number;
  /** 0..1 fraction filled by future-planned spending (stacks on top of actual). */
  plannedFraction: number;
  height?: number;
  patternKey: string;
};

export function BudgetProgressBar({
  color,
  backgroundColor,
  actualFraction,
  plannedFraction,
  height = 14,
  patternKey,
}: BudgetProgressBarProps) {
  // Measured only to compute discrete stripe-line positions for the "planned" overlay —
  // the solid fills below use percentage widths so they render at the correct size on the
  // very first frame, instead of popping in at 0% until onLayout fires (which, on a tab
  // that hasn't been focused/laid out yet, can visibly lag behind first mount).
  const [width, setWidth] = useState(0);

  const onLayout = (e: LayoutChangeEvent) => {
    setWidth(e.nativeEvent.layout.width);
  };

  const safeActual = clamp01(actualFraction);
  const remaining = Math.max(0, 1 - safeActual);
  const safePlanned = Math.min(remaining, Math.max(0, plannedFraction));

  const actualPx = width * safeActual;
  const plannedPx = width * safePlanned;

  return (
    <View
      onLayout={onLayout}
      style={{
        width: '100%',
        height,
        borderRadius: height / 2,
        backgroundColor,
        overflow: 'hidden',
        flexDirection: 'row',
      }}>
      <View style={{ width: `${safeActual * 100}%`, height, backgroundColor: color }} />
      <View style={{ width: `${safePlanned * 100}%`, height, backgroundColor }} />
      {width > 0 && plannedPx > 0 && (
        <Svg
          width={width}
          height={height}
          style={{ position: 'absolute', top: 0, left: 0, overflow: 'visible' }}>
          <Defs>
            <ClipPath id={`clip-${patternKey}`}>
              <Rect x={actualPx} y={0} width={plannedPx} height={height} />
            </ClipPath>
          </Defs>
          <G clipPath={`url(#clip-${patternKey})`}>
            {makeStripeLines(actualPx, plannedPx, height).map((s, i) => (
              <Line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={color} strokeWidth={3} />
            ))}
          </G>
        </Svg>
      )}
    </View>
  );
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

function makeStripeLines(
  startX: number,
  spanWidth: number,
  height: number,
): { x1: number; y1: number; x2: number; y2: number }[] {
  const spacing = 8;
  const out: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const count = Math.ceil((spanWidth + height) / spacing) + 1;
  for (let i = 0; i < count; i++) {
    const x = startX - height + i * spacing;
    out.push({ x1: x, y1: height, x2: x + height, y2: 0 });
  }
  return out;
}
