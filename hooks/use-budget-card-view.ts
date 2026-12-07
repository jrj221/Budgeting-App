import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

export type BudgetCardView = 'bar' | 'fill';

const STORAGE_KEY = 'budget:card-view';

export function useBudgetCardView() {
  const [view, setViewState] = useState<BudgetCardView>('bar');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((v) => {
      if (v === 'bar' || v === 'fill') setViewState(v);
    });
  }, []);

  const setView = useCallback((next: BudgetCardView) => {
    setViewState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  return [view, setView] as const;
}
