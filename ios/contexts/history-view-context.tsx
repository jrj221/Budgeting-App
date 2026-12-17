import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';

export type SortMode = 'time' | 'category' | 'costLowHigh' | 'costHighLow' | 'name';

export const SORT_LABELS: Record<SortMode, string> = {
  time: 'Time',
  category: 'Category',
  costLowHigh: 'Cost (low to high)',
  costHighLow: 'Cost (high to low)',
  name: 'Name',
};
export const SORT_ORDER: SortMode[] = ['time', 'category', 'costLowHigh', 'costHighLow', 'name'];

type HistoryViewValue = {
  sortMode: SortMode;
  setSortMode: (m: SortMode) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedCategoryIds: Set<string> | null;
  setSelectedCategoryIds: (updater: (prev: Set<string> | null) => Set<string> | null) => void;
  dateStart: Date | null;
  setDateStart: (d: Date | null) => void;
  dateEnd: Date | null;
  setDateEnd: (d: Date | null) => void;
  clearFilters: () => void;
};

const HistoryViewContext = createContext<HistoryViewValue | null>(null);

/** Sort + filter state for the History tab, shared with its separate Sort and Filter screens. */
export function HistoryViewProvider({ children }: { children: ReactNode }) {
  const [sortMode, setSortMode] = useState<SortMode>('time');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryIds, setSelectedCategoryIdsState] = useState<Set<string> | null>(null);
  const [dateStart, setDateStart] = useState<Date | null>(null);
  const [dateEnd, setDateEnd] = useState<Date | null>(null);

  const setSelectedCategoryIds = useCallback(
    (updater: (prev: Set<string> | null) => Set<string> | null) => setSelectedCategoryIdsState(updater),
    [],
  );
  const clearFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategoryIdsState(null);
    setDateStart(null);
    setDateEnd(null);
  }, []);

  const value = useMemo(
    () => ({
      sortMode, setSortMode, searchQuery, setSearchQuery, selectedCategoryIds, setSelectedCategoryIds,
      dateStart, setDateStart, dateEnd, setDateEnd, clearFilters,
    }),
    [sortMode, searchQuery, selectedCategoryIds, setSelectedCategoryIds, dateStart, dateEnd, clearFilters],
  );
  return <HistoryViewContext.Provider value={value}>{children}</HistoryViewContext.Provider>;
}

export function useHistoryView() {
  const ctx = useContext(HistoryViewContext);
  if (!ctx) throw new Error('useHistoryView must be used inside HistoryViewProvider');
  return ctx;
}
