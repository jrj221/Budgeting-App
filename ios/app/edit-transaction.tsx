import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  formatCentsDisplay,
  formatDateLabel,
  formatRepeatSummary,
  makeInitialRepeatConfig,
  REPEAT_PERIOD_LABELS,
  RepeatConfig,
  RepeatEndMode,
  RepeatPeriod,
  Transaction,
  TransactionMode,
} from '@/components/add-transaction-card.presenter';
import { AmountInput } from '@/components/amount-input';
import { AnimatedCollapse } from '@/components/animated-collapse';
import { InlineCalendar } from '@/components/inline-calendar';
import { KeyboardDoneBar } from '@/components/keyboard-done-bar';
import { TogglePill } from '@/components/toggle-pill';
import { editStyles as styles } from '@/components/edit-transaction-sheet.styles';
import { isColorSchemeDark, ModeColors, Palette } from '@/constants/colors';
import { useCategories } from '@/contexts/categories-context';
import { useAppTheme } from '@/contexts/theme-context';
import { useGoals } from '@/contexts/goals-context';
import { useTransactions } from '@/contexts/transactions-context';

export default function EditTransactionScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { scheme } = useAppTheme();
  const { categories, getCategory } = useCategories();
  const { getGoalByCategory } = useGoals();
  const {
    transactions,
    updateTransaction,
    updateTransactionAndFuture,
    updateEntireSeries,
    deleteTransaction,
    deleteTransactionAndFuture,
    deleteEntireSeries,
    editSeriesRepeat,
  } = useTransactions();
  const transaction = useMemo(() => transactions.find((t) => t.id === id) ?? null, [transactions, id]);
  const onClose = () => router.back();
  const [categoryOpen, setCategoryOpen] = useState(false);

  const [mode, setMode] = useState<TransactionMode>('spent');
  const [amountDigits, setAmountDigits] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState<Date>(new Date());
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [editingRepeat, setEditingRepeat] = useState(false);
  const [repeatDraft, setRepeatDraft] = useState<RepeatConfig>(() => makeInitialRepeatConfig());


  useEffect(() => {
    if (!transaction) return;
    setMode(transaction.mode);
    setAmountDigits(String(transaction.amountCents));
    setTitle(transaction.title);
    setDate(new Date(transaction.date));
    setCategoryId(transaction.categoryId);
    setIsDatePickerOpen(false);
    setEditingRepeat(false);
    setRepeatDraft(inferRepeatConfig(transaction, transactions) ?? makeInitialRepeatConfig(new Date(transaction.date)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transaction?.id]);

  const isSeries = !!transaction?.seriesId;
  const seriesCount = useMemo(
    () => (transaction?.seriesId ? transactions.filter((t) => t.seriesId === transaction.seriesId).length : 0),
    [transactions, transaction],
  );

  const txCategory = transaction ? getCategory(transaction.categoryId) : null;
  const isGoalTx = !!txCategory?.isGoal;
  const linkedGoal = isGoalTx ? getGoalByCategory(transaction!.categoryId) : null;
  const goalColor = txCategory?.color ?? Palette.brand;

  const autoGoalTitle = (m: TransactionMode) =>
    linkedGoal
      ? m === 'spent'
        ? `Save toward ${linkedGoal.name}`
        : `Withdraw from ${linkedGoal.name}`
      : title;

  const effectiveTitle = isGoalTx ? autoGoalTitle(mode) : title.trim();

  const canSubmit = useMemo(
    () => parseInt(amountDigits || '0', 10) > 0 && effectiveTitle.length > 0,
    [amountDigits, effectiveTitle],
  );

  const buildPatch = () => ({
    mode,
    amountCents: parseInt(amountDigits || '0', 10),
    title: effectiveTitle,
    date: date.toISOString(),
    categoryId,
  });

  const checkGoalBalance = (): { ok: boolean; resultingNet: number } => {
    if (!isGoalTx || !transaction || !linkedGoal) return { ok: true, resultingNet: 0 };
    const newAmount = parseInt(amountDigits || '0', 10);
    let otherNet = 0;
    for (const tx of transactions) {
      if (tx.id === transaction.id) continue;
      if (tx.categoryId !== linkedGoal.categoryId) continue;
      if (tx.mode === 'spent') otherNet += tx.amountCents;
      else if (tx.mode === 'earned') otherNet -= tx.amountCents;
    }
    const delta = mode === 'spent' ? newAmount : -newAmount;
    const resultingNet = otherNet + delta;
    return { ok: resultingNet >= 0, resultingNet };
  };

  const handleSaveOnly = () => {
    if (!transaction || !canSubmit) return;
    if (isGoalTx) {
      const { ok, resultingNet } = checkGoalBalance();
      if (!ok) {
        Alert.alert(
          'Not enough in this goal',
          `Saving this change would push your "${linkedGoal!.name}" goal balance to ${formatCentsDisplay(resultingNet)}. You can't withdraw more than is currently saved.`,
        );
        return;
      }
    }
    updateTransaction(transaction.id, buildPatch());
    onClose();
  };

  const handleSaveAndFuture = () => {
    if (!transaction || !canSubmit) return;
    updateTransactionAndFuture(transaction.id, buildPatch());
    onClose();
  };

  const handleSaveAll = () => {
    if (!transaction || !canSubmit) return;
    updateEntireSeries(transaction.id, buildPatch());
    onClose();
  };

  const dirty =
    !!transaction &&
    (mode !== transaction.mode ||
      parseInt(amountDigits || '0', 10) !== transaction.amountCents ||
      effectiveTitle !== transaction.title ||
      date.getTime() !== new Date(transaction.date).getTime() ||
      categoryId !== transaction.categoryId);

  // One Save button; recurring transactions ask how far the change should reach.
  const handleSave = () => {
    if (!transaction || !canSubmit) return;
    if (!isSeries) {
      handleSaveOnly();
      return;
    }
    Alert.alert('Save changes', 'This transaction repeats. Apply your changes to:', [
      { text: 'Only this one', onPress: handleSaveOnly },
      { text: 'This & future occurrences', onPress: handleSaveAndFuture },
      { text: `All occurrences (${seriesCount})`, onPress: handleSaveAll },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  // One Delete button; recurring transactions ask which occurrences to remove.
  const handleDelete = () => {
    if (!transaction) return;
    if (!isSeries) {
      handleDeleteOnly();
      return;
    }
    Alert.alert('Delete transaction', 'This transaction repeats. Delete:', [
      {
        text: 'Only this one',
        style: 'destructive',
        onPress: () => {
          deleteTransaction(transaction.id);
          onClose();
        },
      },
      {
        text: 'This & future occurrences',
        style: 'destructive',
        onPress: () => {
          deleteTransactionAndFuture(transaction.id);
          onClose();
        },
      },
      {
        text: `All occurrences (${seriesCount})`,
        style: 'destructive',
        onPress: () => {
          deleteEntireSeries(transaction.id);
          onClose();
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleDeleteOnly = () => {
    if (!transaction) return;
    Alert.alert('Delete this transaction?', 'This removes only this entry.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteTransaction(transaction.id);
          onClose();
        },
      },
    ]);
  };

  const handleSaveRepeat = () => {
    if (!transaction) return;
    Alert.alert(
      'Change repeat pattern?',
      'This replaces every future occurrence in the series with the new pattern, starting from this transaction. Past occurrences are unaffected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save pattern',
          style: 'destructive',
          onPress: () => {
            editSeriesRepeat(transaction.id, repeatDraft);
            setEditingRepeat(false);
            onClose();
          },
        },
      ],
    );
  };

  if (!transaction) return null;
  const originalCategory = categories.find((c) => c.id === transaction.categoryId) ?? null;

  const selectedCategory = categoryId ? categories.find((c) => c.id === categoryId) ?? null : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: scheme.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingHorizontal: 20, paddingVertical: 12, borderBottomColor: scheme.border }]}>
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={[styles.headerCancel, { color: scheme.textMuted }]}>Cancel</Text>
          </Pressable>
          <Text style={[styles.headerTitle, { color: scheme.text }]}>Edit transaction</Text>
          <View style={styles.headerSpacer} />
        </View>

          <ScrollView
            contentContainerStyle={[styles.body, { padding: 20, paddingBottom: 40 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {isGoalTx && linkedGoal && (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  padding: 12,
                  borderRadius: 12,
                  backgroundColor: goalColor + '22',
                  borderLeftWidth: 4,
                  borderLeftColor: goalColor,
                }}>
                <Ionicons name="flag" size={18} color={goalColor} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: scheme.text }}>
                    {mode === 'spent' ? 'Goal contribution' : 'Goal withdrawal'}
                  </Text>
                  <Text style={{ fontSize: 12, color: scheme.textMuted }}>
                    {linkedGoal.name} · Title and category are managed by the goal.
                  </Text>
                </View>
              </View>
            )}

            <View style={[styles.modeRow, { backgroundColor: scheme.toggleTrack }]}>
              {(['spent', 'earned'] as TransactionMode[]).map((m) => {
                const active = mode === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setMode(m)}
                    style={[
                      styles.modeBtn,
                      active && styles.modeBtnActive,
                      active && { backgroundColor: ModeColors[m] },
                    ]}>
                    <Text style={[styles.modeText, { color: scheme.textMuted }, active && styles.modeTextActive]}>
                      {m === 'spent' ? 'Spent' : 'Earned'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <AmountInput
              digits={amountDigits}
              onChangeDigits={setAmountDigits}
              accessoryViewId="edit-done"
                            wrapStyle={styles.amountWrap}
              textStyle={[styles.amount, { color: scheme.text }]}
              placeholderStyle={styles.amountMuted}
            />

            {isGoalTx ? (
              <View style={[styles.titleInput, { backgroundColor: scheme.surface, justifyContent: 'center' }]}>
                <Text style={{ fontSize: 17, fontWeight: '500', color: scheme.text }}>
                  {effectiveTitle}
                </Text>
              </View>
            ) : (
              <TextInput
                style={[styles.titleInput, { backgroundColor: scheme.surface, color: scheme.text }]}
                placeholder="What's it for?"
                placeholderTextColor={scheme.textMuted}
                value={title}
                onChangeText={setTitle}
                returnKeyType="done"
              />
            )}

            <Pressable
              style={[styles.row, { backgroundColor: scheme.surface }]}
              onPress={() => {
                Keyboard.dismiss();
                setIsDatePickerOpen((v) => !v);
              }}>
              <View style={styles.rowLeft}>
                <Ionicons name="calendar-outline" size={20} color={scheme.text} />
                <Text style={[styles.rowLabel, { color: scheme.text }]}>Date</Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={[styles.rowValue, { color: scheme.text }]}>{formatDateLabel(date)}</Text>
                <Ionicons
                  name={isDatePickerOpen ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={scheme.textMuted}
                />
              </View>
            </Pressable>
            <AnimatedCollapse expanded={isDatePickerOpen}>
              <InlineCalendar value={date} onChange={setDate} />
            </AnimatedCollapse>

            {!isGoalTx && (
              <View>
                <Pressable
                  style={[styles.row, { backgroundColor: scheme.surface }]}
                  onPress={() => {
                    Keyboard.dismiss();
                    setCategoryOpen((v) => !v);
                  }}>
                  <View style={styles.rowLeft}>
                    <View style={[styles.catDot, { backgroundColor: selectedCategory?.color ?? Palette.uncategorized }]} />
                    <Text style={[styles.rowLabel, { color: scheme.text }]}>Category</Text>
                  </View>
                  <View style={styles.rowRight}>
                    <Text style={[styles.rowValue, { color: scheme.text }]}>{selectedCategory?.name ?? 'None'}</Text>
                    <Ionicons name={categoryOpen ? 'chevron-up' : 'chevron-down'} size={18} color={scheme.textMuted} />
                  </View>
                </Pressable>
                <AnimatedCollapse expanded={categoryOpen}>
                  <View
                    style={{
                      marginTop: 8,
                      height: 300,
                      borderRadius: 14,
                      overflow: 'hidden',
                      backgroundColor: scheme.surface,
                      borderWidth: 1,
                      borderColor: scheme.border,
                    }}>
                    <ScrollView nestedScrollEnabled showsVerticalScrollIndicator>
                      {[{ id: null as string | null, name: 'None', color: Palette.uncategorized }, ...[...categories.filter((c) => !c.isGoal)].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))].map(
                        (cat, i) => {
                          const active = categoryId === cat.id;
                          return (
                            <Pressable
                              key={cat.id ?? 'none'}
                              onPress={() => {
                                setCategoryId(cat.id);
                                setCategoryOpen(false);
                              }}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 10,
                                paddingHorizontal: 14,
                                paddingVertical: 14,
                                borderTopWidth: i === 0 ? 0 : 1,
                                borderTopColor: scheme.border,
                              }}>
                              <View style={[styles.catDot, { backgroundColor: cat.color }]} />
                              <Text style={[styles.catName, { color: scheme.text, flex: 1 }]}>{cat.name}</Text>
                              {active && <Ionicons name="checkmark" size={18} color={Palette.brand} />}
                            </Pressable>
                          );
                        },
                      )}
                    </ScrollView>
                  </View>
                </AnimatedCollapse>
                {originalCategory && categoryId !== transaction.categoryId && (
                  <Text style={{ marginTop: 6, fontSize: 12, color: scheme.textMuted }}>
                    Previously: {originalCategory.name}
                  </Text>
                )}
              </View>
            )}

            {dirty && (
              <Pressable
                style={[styles.saveBtn, { backgroundColor: scheme.lineChart }, !canSubmit && styles.saveDisabled]}
                disabled={!canSubmit}
                onPress={handleSave}>
                <Text style={styles.saveText}>Save changes</Text>
              </Pressable>
            )}

            {isSeries && (
              <View style={[styles.row, { backgroundColor: scheme.surface, flexDirection: 'column', alignItems: 'stretch', gap: 10 }]}>
                <Pressable
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                  onPress={() => setEditingRepeat((v) => !v)}>
                  <View style={styles.rowLeft}>
                    <Ionicons name="repeat" size={18} color={scheme.text} />
                    <Text style={[styles.rowLabel, { color: scheme.text }]}>Edit repeat pattern</Text>
                  </View>
                  <Ionicons name={editingRepeat ? 'chevron-up' : 'chevron-down'} size={18} color={scheme.textMuted} />
                </Pressable>

                <AnimatedCollapse expanded={editingRepeat}>
                  <View style={{ gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={[styles.rowLabel, { color: scheme.text }]}>Repeat this transaction</Text>
                      <TogglePill
                        value={repeatDraft.enabled}
                        onValueChange={(enabled) => setRepeatDraft((r) => ({ ...r, enabled }))}
                        accessibilityLabel="Repeat"
                      />
                    </View>

                    {repeatDraft.enabled && (
                      <>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={{ color: scheme.text }}>Every</Text>
                          <TextInput
                            style={{ borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15, minWidth: 52, textAlign: 'center', backgroundColor: scheme.cardBackground, color: scheme.text }}
                            keyboardType="number-pad"
                            value={String(repeatDraft.every)}
                            onChangeText={(v) => {
                              const n = parseInt(v.replace(/\D/g, ''), 10);
                              if (Number.isFinite(n) && n >= 1) setRepeatDraft((r) => ({ ...r, every: n }));
                            }}
                            maxLength={3}
                          />
                          <View style={{ flex: 1, flexDirection: 'row', borderRadius: 999, padding: 3, backgroundColor: scheme.toggleTrack }}>
                            {(['weeks', 'months'] as RepeatPeriod[]).map((p) => {
                              const active = repeatDraft.period === p;
                              return (
                                <Pressable
                                  key={p}
                                  onPress={() => setRepeatDraft((r) => ({ ...r, period: p }))}
                                  style={{ flex: 1, paddingVertical: 7, alignItems: 'center', borderRadius: 999, backgroundColor: active ? scheme.cardBackground : 'transparent' }}>
                                  <Text style={{ fontSize: 13, fontWeight: '600', color: active ? scheme.text : scheme.textMuted }}>
                                    {repeatDraft.every === 1 ? REPEAT_PERIOD_LABELS[p].singular : REPEAT_PERIOD_LABELS[p].plural}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>

                        <View style={{ flexDirection: 'row', borderRadius: 999, padding: 3, backgroundColor: scheme.toggleTrack }}>
                          {(['date', 'count', 'indefinite'] as RepeatEndMode[]).map((m) => {
                            const active = repeatDraft.endMode === m;
                            return (
                              <Pressable
                                key={m}
                                onPress={() => setRepeatDraft((r) => ({ ...r, endMode: m }))}
                                style={{ flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 999, backgroundColor: active ? scheme.cardBackground : 'transparent' }}>
                                <Text style={{ fontSize: 13, fontWeight: '600', color: active ? scheme.text : scheme.textMuted }}>
                                  {m === 'date' ? 'Until date' : m === 'count' ? 'After N times' : 'Indefinitely'}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>

                        {repeatDraft.endMode === 'date' ? (
                          <InlineCalendar value={repeatDraft.endDate} onChange={(d) => setRepeatDraft((r) => ({ ...r, endDate: d }))} />
                        ) : repeatDraft.endMode === 'count' ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Text style={{ color: scheme.text }}>Number of times</Text>
                            <TextInput
                              style={{ borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15, minWidth: 52, textAlign: 'center', backgroundColor: scheme.cardBackground, color: scheme.text }}
                              keyboardType="number-pad"
                              value={String(repeatDraft.count)}
                              onChangeText={(v) => {
                                const n = parseInt(v.replace(/\D/g, ''), 10);
                                if (Number.isFinite(n) && n >= 1) setRepeatDraft((r) => ({ ...r, count: n }));
                              }}
                              maxLength={3}
                            />
                          </View>
                        ) : null}

                        <Text style={{ fontSize: 12, color: scheme.textMuted, textAlign: 'center' }}>
                          {formatRepeatSummary(repeatDraft)}
                        </Text>
                      </>
                    )}

                    <Pressable style={styles.saveAltBtn} onPress={handleSaveRepeat}>
                      <Text style={styles.saveAltText}>Save pattern</Text>
                    </Pressable>
                  </View>
                </AnimatedCollapse>
              </View>
            )}

            <View style={styles.dangerZone}>
              <Pressable style={styles.dangerBtn} onPress={handleDelete}>
                <Ionicons name="trash-outline" size={18} color={Palette.spent} />
                <Text style={styles.dangerText}>Delete</Text>
              </Pressable>
            </View>
          </ScrollView>
      </KeyboardAvoidingView>
      <KeyboardDoneBar />
    </SafeAreaView>
  );
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Infers a RepeatConfig from an existing series' sibling dates, so "Edit repeat pattern" opens
 * reflecting the pattern already in effect instead of always defaulting to "off". Only every/
 * period/endMode/count/endDate are inferred — enabled is true whenever a series exists.
 */
function inferRepeatConfig(transaction: Transaction, allTransactions: Transaction[]): RepeatConfig | null {
  if (!transaction.seriesId) return null;
  const siblings = allTransactions
    .filter((t) => t.seriesId === transaction.seriesId)
    .map((t) => new Date(t.date).getTime())
    .sort((a, b) => a - b);
  if (siblings.length < 2) return null;

  const gapDays = Math.round((siblings[1] - siblings[0]) / MS_PER_DAY);
  const period: RepeatPeriod = gapDays % 28 === 0 || gapDays % 30 === 0 || gapDays % 31 === 0 ? 'months' : 'weeks';
  const every = period === 'months' ? Math.max(1, Math.round(gapDays / 30)) : Math.max(1, Math.round(gapDays / 7));

  const endDate = new Date(siblings[siblings.length - 1]);
  endDate.setHours(23, 59, 59, 999);

  return {
    enabled: true,
    every,
    period,
    endMode: 'date',
    endDate,
    count: siblings.length,
  };
}
