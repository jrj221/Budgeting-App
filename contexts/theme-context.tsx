import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ColorScheme, COLOR_SCHEMES, DEFAULT_COLOR_SCHEME_ID } from '@/constants/colors';
import { STORAGE_KEYS } from '@/storage/keys';

/**
 * Color scheme is a per-device display preference, not budget data — it stays in local
 * AsyncStorage always, independent of sign-in state or which budget is active, so switching
 * accounts/budgets never changes how the app looks.
 */
type ThemeContextValue = {
  scheme: ColorScheme;
  schemes: ColorScheme[];
  hydrated: boolean;
  setSchemeId: (id: string) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [schemeId, setSchemeIdState] = useState(DEFAULT_COLOR_SCHEME_ID);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEYS.SCHEME_ID)
      .then((stored) => {
        if (stored && COLOR_SCHEMES.some((s) => s.id === stored)) setSchemeIdState(stored);
      })
      .finally(() => setHydrated(true));
  }, []);

  const setSchemeId = useCallback((id: string) => {
    if (!COLOR_SCHEMES.some((s) => s.id === id)) return;
    setSchemeIdState(id);
    AsyncStorage.setItem(STORAGE_KEYS.SCHEME_ID, id).catch(() => {});
  }, []);

  const scheme = useMemo(() => COLOR_SCHEMES.find((s) => s.id === schemeId) ?? COLOR_SCHEMES[0], [schemeId]);

  const value = useMemo(
    () => ({ scheme, schemes: COLOR_SCHEMES, hydrated, setSchemeId }),
    [scheme, hydrated, setSchemeId],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useAppTheme must be used inside ThemeProvider');
  return ctx;
}
