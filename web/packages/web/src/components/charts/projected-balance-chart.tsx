import { type CashflowData } from '@budget/shared';
import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts';

function formatCompactCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const dollars = Math.abs(cents) / 100;
  if (dollars >= 1_000_000) {
    const v = dollars / 1_000_000;
    return `${sign}$${v >= 10 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')}m`;
  }
  if (dollars >= 1_000) {
    const v = dollars / 1_000;
    return `${sign}$${v >= 10 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return `${sign}$${Math.round(dollars)}`;
}

function formatSignedCentsWithCommas(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const dollars = (Math.abs(cents) / 100).toFixed(2);
  const [whole, frac] = dollars.split('.');
  const wholeWithCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}$${wholeWithCommas}.${frac}`;
}

function formatDateShort(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Rounds a step size up to the nearest "nice" 1/2/5 * 10^n increment. */
function niceStep(rawStep: number): number {
  if (rawStep <= 0) return 1;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  let niceNormalized: number;
  if (normalized <= 1) niceNormalized = 1;
  else if (normalized <= 2) niceNormalized = 2;
  else if (normalized <= 5) niceNormalized = 5;
  else niceNormalized = 10;
  return niceNormalized * magnitude;
}

/**
 * Picks 5-6 evenly spaced "nice" tick values spanning [min, max], always including 0
 * when it falls in range. Dynamically rescales with the data (e.g. $20 steps for a
 * small budget, $500 steps for a large one) instead of Recharts' default tick picker.
 */
function niceTicks(min: number, max: number, targetCount = 6): number[] {
  if (min === max) return [min];
  const range = max - min;
  const rawStep = range / (targetCount - 1);
  const step = niceStep(rawStep);
  const niceMin = Math.floor(min / step) * step;
  const niceMax = Math.ceil(max / step) * step;

  const ticks: number[] = [];
  for (let v = niceMin; v <= niceMax + step / 2; v += step) {
    ticks.push(Math.round(v * 100) / 100);
  }
  return ticks;
}

type Point = { x: number; y: number };

export function ProjectedBalanceChart({ data, lineColor, mutedColor }: { data: CashflowData; lineColor: string; mutedColor: string }) {
  const points = useMemo(() => data.points.map((p) => ({ x: p.x, y: p.y / 100 })), [data.points]);
  const [hovered, setHovered] = useState<Point | null>(null);

  const minY = Math.min(0, ...points.map((p) => p.y));
  const maxY = Math.max(0, ...points.map((p) => p.y));

  const yTicks = useMemo(() => niceTicks(minY, maxY), [minY, maxY]);
  const domainMin = yTicks[0];
  const domainMax = yTicks[yTicks.length - 1];

  const displayed = hovered ?? points[points.length - 1] ?? null;

  return (
    <div>
      {displayed && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 12, color: mutedColor }}>{formatDateShort(displayed.x)}</span>
          <span
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: lineColor,
            }}
          >
            {formatSignedCentsWithCommas(displayed.y * 100)}
          </span>
        </div>
      )}
      <ResponsiveContainer width="100%" height={200}>
        <LineChart
          data={points}
          margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
          onMouseMove={(state) => {
            if (typeof state?.activeTooltipIndex === 'number') {
              const point = points[state.activeTooltipIndex];
              if (point) setHovered(point);
              return;
            }
            if (typeof state?.activeLabel === 'number') {
              const label = state.activeLabel;
              const point = points.find((p) => p.x === label);
              if (point) setHovered(point);
            }
          }}
          onMouseLeave={() => setHovered(null)}
        >
          <CartesianGrid horizontal vertical={false} stroke="currentColor" strokeOpacity={0.1} />
          <XAxis
            dataKey="x"
            type="number"
            domain={[data.xMin, data.xMax]}
            tickFormatter={formatDateShort}
            tick={{ fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v: number) => formatCompactCents(v * 100)}
            tick={{ fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={48}
            domain={[domainMin, domainMax]}
            ticks={yTicks}
          />
          <ReferenceLine y={0} stroke="currentColor" strokeOpacity={0.25} strokeDasharray="4 4" />
          <Line type="monotone" dataKey="y" stroke={lineColor} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
