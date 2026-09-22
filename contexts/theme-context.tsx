import { useMemo } from 'react';
import { ColorScheme, COLOR_SCHEMES } from '@/constants/colors';
import { useBudgetPreferences } from './budget-preferences-context';

export function useAppTheme(): {
  scheme: ColorScheme;
  schemes: ColorScheme[];
  hydrated: boolean;
  setSchemeId: (id: string) => void;
} {
  const { preferences, hydrated, setSchemeId } = useBudgetPreferences();
  const scheme = useMemo(
    () => COLOR_SCHEMES.find((s) => s.id === preferences.schemeId) ?? COLOR_SCHEMES[0],
    [preferences.schemeId],
  );
  return { scheme, schemes: COLOR_SCHEMES, hydrated, setSchemeId };
}
