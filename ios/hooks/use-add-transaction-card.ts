import { useCallback, useMemo, useState } from 'react';

import {
  buildTransactionSeries,
  DraftTransaction,
  isDraftAmountValid,
  makeInitialDraft,
  makeInitialRepeatConfig,
  RepeatConfig,
  RepeatEndMode,
  RepeatPeriod,
  resolveTitle,
  sanitizeAmountDigits,
  Transaction,
  TransactionMode,
} from '@/components/add-transaction-card.presenter';
import { useCategories } from '@/contexts/categories-context';
import { usePreferences } from '@/contexts/preferences-context';

export type UseAddTransactionCardOptions = {
  onSubmit?: (transactions: Transaction[]) => void;
};

export function useAddTransactionCard(options: UseAddTransactionCardOptions = {}) {
  const { onSubmit } = options;
  const {
    categories,
    addCategory: addCategoryToStore,
    deleteCategory: deleteCategoryFromStore,
    renameCategory,
    setCategoryColor,
    setCategoryIcon,
  } = useCategories();
  const { preferences } = usePreferences();

  const [draft, setDraft] = useState<DraftTransaction>(makeInitialDraft);
  const [titleError, setTitleError] = useState(false);
  const [repeat, setRepeat] = useState<RepeatConfig>(() => makeInitialRepeatConfig());
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [isCategorySheetOpen, setIsCategorySheetOpen] = useState(false);
  const [isRepeatSheetOpen, setIsRepeatSheetOpen] = useState(false);
  const [isEditingCategories, setIsEditingCategories] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const setMode = useCallback((mode: TransactionMode) => {
    setDraft((d) => ({
      ...d,
      mode,
      categoryId: mode === 'earned' ? null : d.categoryId,
    }));
  }, []);

  const setAmountFromInput = useCallback((input: string) => {
    setDraft((d) => ({ ...d, amountDigits: sanitizeAmountDigits(input) }));
  }, []);

  const setTitle = useCallback((title: string) => {
    setDraft((d) => ({ ...d, title }));
    if (title.trim().length > 0) setTitleError(false);
  }, []);

  const setDate = useCallback((date: Date) => {
    setDraft((d) => ({ ...d, date }));
  }, []);

  const toggleDatePicker = useCallback(() => {
    setIsDatePickerOpen((v) => !v);
  }, []);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === draft.categoryId) ?? null,
    [categories, draft.categoryId],
  );

  const openCategorySheet = useCallback(() => {
    setIsCategorySheetOpen(true);
  }, []);

  /** Hides the sheet but keeps its edit state (used while a picker screen is open on top). */
  const hideCategorySheet = useCallback(() => {
    setIsCategorySheetOpen(false);
  }, []);

  const closeCategorySheet = useCallback(() => {
    setIsCategorySheetOpen(false);
    setIsEditingCategories(false);
    setNewCategoryName('');
  }, []);

  const selectCategory = useCallback((id: string | null) => {
    setDraft((d) => ({ ...d, categoryId: id }));
  }, []);

  const toggleEditCategories = useCallback(() => {
    setIsEditingCategories((v) => !v);
  }, []);

  const addCategory = useCallback(
    (color?: string, icon?: string) => {
      const created = addCategoryToStore(newCategoryName, color, false, icon);
      if (created) setNewCategoryName('');
      return created;
    },
    [addCategoryToStore, newCategoryName],
  );

  const deleteCategory = useCallback(
    (id: string) => {
      deleteCategoryFromStore(id);
      setDraft((d) => (d.categoryId === id ? { ...d, categoryId: null } : d));
    },
    [deleteCategoryFromStore],
  );

  const openRepeatSheet = useCallback(() => setIsRepeatSheetOpen(true), []);
  const closeRepeatSheet = useCallback(() => setIsRepeatSheetOpen(false), []);

  const setRepeatEnabled = useCallback((enabled: boolean) => {
    setRepeat((r) => ({ ...r, enabled }));
  }, []);

  const setRepeatEvery = useCallback((every: number) => {
    setRepeat((r) => ({ ...r, every: Math.max(1, Math.floor(every || 1)) }));
  }, []);

  const setRepeatPeriod = useCallback((period: RepeatPeriod) => {
    setRepeat((r) => ({ ...r, period }));
  }, []);

  const setRepeatEndMode = useCallback((endMode: RepeatEndMode) => {
    setRepeat((r) => ({ ...r, endMode }));
  }, []);

  const setRepeatEndDate = useCallback((endDate: Date) => {
    setRepeat((r) => ({ ...r, endDate }));
  }, []);

  const setRepeatCount = useCallback((count: number) => {
    setRepeat((r) => ({ ...r, count: Math.max(1, Math.floor(count || 1)) }));
  }, []);

  const canSubmit = useMemo(() => isDraftAmountValid(draft), [draft]);

  const submit = useCallback(() => {
    if (!isDraftAmountValid(draft)) return;
    if (preferences.requireNamedTransactions && draft.title.trim() === '') {
      setTitleError(true);
      return;
    }
    const resolvedDraft = { ...draft, title: resolveTitle(draft.title, draft.mode) };
    const series = buildTransactionSeries(resolvedDraft, repeat);
    onSubmit?.(series);
    setDraft({ ...makeInitialDraft(), mode: draft.mode });
    setRepeat(makeInitialRepeatConfig());
    setIsDatePickerOpen(false);
    setTitleError(false);
  }, [draft, repeat, onSubmit, preferences.requireNamedTransactions]);

  return {
    draft,
    repeat,
    categories,
    selectedCategory,
    isDatePickerOpen,
    isCategorySheetOpen,
    isRepeatSheetOpen,
    isEditingCategories,
    newCategoryName,
    canSubmit,
    titleError,
    setMode,
    setAmountFromInput,
    setTitle,
    setDate,
    toggleDatePicker,
    openCategorySheet,
    closeCategorySheet,
    hideCategorySheet,
    selectCategory,
    toggleEditCategories,
    addCategory,
    deleteCategory,
    renameCategory,
    setCategoryColor,
    setCategoryIcon,
    setNewCategoryName,
    openRepeatSheet,
    closeRepeatSheet,
    setRepeatEnabled,
    setRepeatEvery,
    setRepeatPeriod,
    setRepeatEndMode,
    setRepeatEndDate,
    setRepeatCount,
    submit,
  };
}
