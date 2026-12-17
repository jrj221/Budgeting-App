import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';

type GoalDraftContextValue = {
  icon: string;
  color: string;
  setIcon: (icon: string) => void;
  setColor: (color: string) => void;
  reset: (icon: string, color: string) => void;
};

const GoalDraftContext = createContext<GoalDraftContextValue | null>(null);

/**
 * The goal editor and its icon/colour screen are separate routes, so the icon and colour being
 * edited live here where both can read and write them (the editor screen stays mounted
 * underneath while the icon screen is open, so its other fields persist on their own).
 */
export function GoalDraftProvider({ children }: { children: ReactNode }) {
  const [icon, setIcon] = useState('flag');
  const [color, setColor] = useState('#3b82f6');
  const reset = useCallback((i: string, c: string) => {
    setIcon(i);
    setColor(c);
  }, []);
  const value = useMemo(() => ({ icon, color, setIcon, setColor, reset }), [icon, color, reset]);
  return <GoalDraftContext.Provider value={value}>{children}</GoalDraftContext.Provider>;
}

export function useGoalDraft() {
  const ctx = useContext(GoalDraftContext);
  if (!ctx) throw new Error('useGoalDraft must be used inside GoalDraftProvider');
  return ctx;
}
