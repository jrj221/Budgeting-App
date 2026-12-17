import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { STORAGE_KEYS } from '../storage/keys';

type OnboardingContextValue = {
  hasSeenWelcome: boolean;
  markWelcomeSeen: () => void;
  resetWelcome: () => void;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

function readInitialHasSeenWelcome(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.HAS_SEEN_WELCOME) === '1';
  } catch {
    return false;
  }
}

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [hasSeenWelcome, setHasSeenWelcome] = useState(readInitialHasSeenWelcome);

  const markWelcomeSeen = useCallback(() => {
    setHasSeenWelcome(true);
    try {
      window.localStorage.setItem(STORAGE_KEYS.HAS_SEEN_WELCOME, '1');
    } catch {
      // best-effort: even without persistence the flag stays for this session
    }
  }, []);

  const resetWelcome = useCallback(() => {
    setHasSeenWelcome(false);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.HAS_SEEN_WELCOME);
    } catch {
      // best-effort
    }
  }, []);

  const value = useMemo(
    () => ({ hasSeenWelcome, markWelcomeSeen, resetWelcome }),
    [hasSeenWelcome, markWelcomeSeen, resetWelcome],
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  const ctx = useContext(OnboardingContext);
  if (!ctx) throw new Error('useOnboarding must be used inside OnboardingProvider');
  return ctx;
}
