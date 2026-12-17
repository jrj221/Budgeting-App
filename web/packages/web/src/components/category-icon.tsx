import * as Fa from 'react-icons/fa';
import type { IconType } from 'react-icons';
import type { CategoryIconName } from '@budget/shared';

/** Converts a shared CategoryIconName (kebab-case, e.g. "gas-pump") to its react-icons/fa export name (e.g. "FaGasPump"). */
function toFaComponentName(name: string): string {
  return 'Fa' + name.split('-').map((p) => p[0].toUpperCase() + p.slice(1)).join('');
}

export function CategoryIcon({
  name,
  size = 20,
  color,
}: {
  name: CategoryIconName | string;
  size?: number;
  color?: string;
}) {
  const Icon = (Fa as unknown as Record<string, IconType>)[toFaComponentName(name)] ?? Fa.FaTag;
  return <Icon size={size} color={color} />;
}
