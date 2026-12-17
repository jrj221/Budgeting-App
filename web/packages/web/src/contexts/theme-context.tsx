import { COLOR_SCHEMES, DEFAULT_COLOR_SCHEME_ID, type ColorScheme } from '@budget/shared';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { STORAGE_KEYS } from '../storage/keys';

/**
 * Color scheme is a per-browser display preference, not budget data — it stays in localStorage
 * always and is never synced, so each device keeps its own look.
 */
type ThemeContextValue = {
  scheme: ColorScheme;
  schemes: ColorScheme[];
  setSchemeId: (id: string) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredSchemeId(): string {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS.SCHEME_ID);
    if (stored && COLOR_SCHEMES.some((s) => s.id === stored)) return stored;
  } catch {
    // fall through to the default
  }
  return DEFAULT_COLOR_SCHEME_ID;
}

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [schemeId, setSchemeIdState] = useState(readStoredSchemeId);

  const setSchemeId = useCallback((id: string) => {
    if (!COLOR_SCHEMES.some((s) => s.id === id)) return;
    setSchemeIdState(id);
    try {
      window.localStorage.setItem(STORAGE_KEYS.SCHEME_ID, id);
    } catch {
      // best-effort
    }
  }, []);

  const scheme = useMemo(() => COLOR_SCHEMES.find((s) => s.id === schemeId) ?? COLOR_SCHEMES[0], [schemeId]);
  const value = useMemo(() => ({ scheme, schemes: COLOR_SCHEMES, setSchemeId }), [scheme, setSchemeId]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useAppTheme must be used inside AppThemeProvider');
  return ctx;
}
