import { createContext, ReactNode, useCallback, useContext, useMemo, useRef, useState } from 'react';

type CategoryPickValue = {
  /** Category currently selected on the screen that opened the picker. */
  selectedId: string | null;
  begin: (selectedId: string | null) => void;
  choose: (id: string | null) => void;
  /** Returns (once) what the picker chose, or null if nothing was chosen. */
  take: () => { id: string | null } | null;
};

const CategoryPickContext = createContext<CategoryPickValue | null>(null);

/** Hands a category choice from the select-category screen back to the screen that opened it. */
export function CategoryPickProvider({ children }: { children: ReactNode }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const result = useRef<{ id: string | null } | null>(null);

  const begin = useCallback((id: string | null) => {
    result.current = null;
    setSelectedId(id);
  }, []);
  const choose = useCallback((id: string | null) => {
    result.current = { id };
    setSelectedId(id);
  }, []);
  const take = useCallback(() => {
    const r = result.current;
    result.current = null;
    return r;
  }, []);

  const value = useMemo(() => ({ selectedId, begin, choose, take }), [selectedId, begin, choose, take]);
  return <CategoryPickContext.Provider value={value}>{children}</CategoryPickContext.Provider>;
}

export function useCategoryPick() {
  const ctx = useContext(CategoryPickContext);
  if (!ctx) throw new Error('useCategoryPick must be used inside CategoryPickProvider');
  return ctx;
}
