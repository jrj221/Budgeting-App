import { paleColor, type CategoryDistributionEntry } from '@budget/shared';
import { Cell, Pie, PieChart } from 'recharts';

export function SpendingPieChart({
  data,
  filterKey,
  hoveredKey,
  onHoverSlice,
}: {
  data: CategoryDistributionEntry[];
  filterKey: string;
  hoveredKey: string | null;
  onHoverSlice: (key: string | null) => void;
}) {
  return (
    <PieChart width={220} height={220}>
      <Pie
        key={filterKey}
        data={data}
        dataKey="value"
        nameKey="label"
        innerRadius={55}
        outerRadius={90}
        paddingAngle={1}
        isAnimationActive
        animationDuration={500}
        animationEasing="ease-out"
      >
        {data.map((entry) => {
          const isHovered = hoveredKey === entry.key;
          return (
            <Cell
              key={entry.key}
              fill={isHovered ? paleColor(entry.color, 0.55) : entry.color}
              opacity={hoveredKey && !isHovered ? 0.25 : 1}
              stroke={isHovered ? entry.color : 'transparent'}
              strokeWidth={isHovered ? 2 : 0}
              style={{
                transition: 'opacity 150ms ease-out, fill 150ms ease-out',
                cursor: 'pointer',
                outline: 'none',
              }}
              onMouseEnter={() => onHoverSlice(entry.key)}
              onMouseLeave={() => onHoverSlice(null)}
            />
          );
        })}
      </Pie>
    </PieChart>
  );
}
