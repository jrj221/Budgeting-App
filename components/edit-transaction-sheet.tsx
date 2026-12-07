import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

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
import { editStyles as styles } from '@/components/edit-transaction-sheet.styles';
import { isColorSchemeDark, ModeColors, Palette } from '@/constants/colors';
import { useCategories } from '@/contexts/categories-context';
import { useAppTheme } from '@/contexts/theme-context';
import { useGoals } from '@/contexts/goals-context';
import { useTransactions } from '@/contexts/transactions-context';

const EDIT_NUMPAD_ACCESSORY_ID = 'edit-number-pad-done';

type EditTransactionSheetProps = {
  visible: boolean;
  transaction: Transaction | null;
  onClose: () => void;
};

export function EditTransactionSheet({
  visible,
  transaction,
  onClose,
}: EditTransactionSheetProps) {
  const { scheme } = useAppTheme();
  const isDark = isColorSchemeDark(scheme);
  const { categories, getCategory } = useCategories();
  const { getGoalByCategory } = useGoals();
  const {
    transactions,
    updateTransaction,
    updateTransactionAndFuture,
    deleteTransaction,
    deleteTransactionAndFuture,
    deleteEntireSeries,
    editSeriesRepeat,
  } = useTransactions();

  const [mode, setMode] = useState<TransactionMode>('spent');
  const [amountDigits, setAmountDigits] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState<Date>(new Date());
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [editingRepeat, setEditingRepeat] = useState(false);
  const [repeatDraft, setRepeatDraft] = useState<RepeatConfig>(() => makeInitialRepeatConfig());


  const translateY = useSharedValue(0);
  const baseY = useSharedValue(0);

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
  }, [transaction]);

  useEffect(() => {
    if (visible) {
      translateY.value = 0;
      baseY.value = 0;
    }
  }, [visible, translateY, baseY]);

  const dragGesture = useMemo(
    () =>
      Gesture.Pan()
        .onUpdate((e) => {
          translateY.value = Math.max(0, baseY.value + e.translationY);
        })
        .onEnd((e) => {
          const finalY = Math.max(0, baseY.value + e.translationY);
          if (finalY > 120 || e.velocityY > 800) {
            baseY.value = 0;
            translateY.value = withTiming(0, { duration: 180 });
            runOnJS(onClose)();
          } else {
            baseY.value = 0;
            translateY.value = withTiming(0, { duration: 180 });
          }
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onClose],
  );

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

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

  const handleDeleteAndFuture = () => {
    if (!transaction) return;
    Alert.alert(
      'Delete this and all future?',
      'This entry plus every future occurrence in the series will be removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete all',
          style: 'destructive',
          onPress: () => {
            deleteTransactionAndFuture(transaction.id);
            onClose();
          },
        },
      ],
    );
  };

  const handleDeleteEntireSeries = () => {
    if (!transaction) return;
    Alert.alert(
      'Delete entire series?',
      `Delete all ${seriesCount} occurrences in this series, including past ones? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete all',
          style: 'destructive',
          onPress: () => {
            deleteEntireSeries(transaction.id);
            onClose();
          },
        },
      ],
    );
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
  const selectedCategory = categories.find((c) => c.id === categoryId) ?? null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalRoot}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <Animated.View style={[styles.sheet, { backgroundColor: scheme.background }, sheetAnimatedStyle]}>
          <GestureDetector gesture={dragGesture}>
            <View style={styles.dragHandleArea}>
              <View style={styles.grabber} />
              <View style={[styles.header, { borderBottomColor: scheme.border }]}>
                <Pressable onPress={onClose} hitSlop={10}>
                  <Text style={[styles.headerCancel, { color: scheme.textMuted }]}>Cancel</Text>
                </Pressable>
                <Text style={[styles.headerTitle, { color: scheme.text }]}>Edit transaction</Text>
                <View style={styles.headerSpacer} />
              </View>
            </View>
          </GestureDetector>

          <ScrollView
            contentContainerStyle={styles.body}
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
              accessoryViewId={EDIT_NUMPAD_ACCESSORY_ID}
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
            {isDatePickerOpen && (
              <View style={[styles.wheelWrap, styles.calendarWrap, { backgroundColor: scheme.surface, borderColor: scheme.border }]}>
                <View style={styles.calendarScale}>
                  <DateTimePicker
                    value={date}
                    mode="date"
                    display="inline"
                    themeVariant={isDark ? 'dark' : 'light'}
                    accentColor={scheme.lineChart}
                    onChange={(_, d) => {
                      if (d) setDate(d);
                    }}
                  />
                </View>
              </View>
            )}

            {!isGoalTx && (
            <View>
              <Text style={[styles.rowLabel, { color: scheme.text, marginBottom: 8 }]}>Category</Text>
              <View style={styles.catGrid}>
                <Pressable
                  onPress={() => setCategoryId(null)}
                  style={[styles.catChip, { backgroundColor: scheme.surface, borderColor: scheme.border }, categoryId === null && [styles.catChipActive, { backgroundColor: scheme.background, borderColor: Palette.brand }]]}>
                  <View style={[styles.catDot, { backgroundColor: Palette.uncategorized }]} />
                  <Text style={[styles.catName, { color: scheme.text }]}>None</Text>
                </Pressable>
                {categories.map((cat) => {
                  const active = categoryId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setCategoryId(cat.id)}
                      style={[styles.catChip, { backgroundColor: scheme.surface, borderColor: scheme.border }, active && [styles.catChipActive, { backgroundColor: scheme.background, borderColor: Palette.brand }]]}>
                      <View style={[styles.catDot, { backgroundColor: cat.color }]} />
                      <Text style={[styles.catName, { color: scheme.text }]}>{cat.name}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {originalCategory && categoryId !== transaction.categoryId && (
                <Text style={{ marginTop: 6, fontSize: 12, color: scheme.textMuted }}>
                  Previously: {originalCategory.name}
                </Text>
              )}
            </View>
            )}

            <Pressable
              style={[styles.saveBtn, !canSubmit && styles.saveDisabled]}
              disabled={!canSubmit}
              onPress={handleSaveOnly}>
              <Text style={styles.saveText}>{isSeries ? 'Save only this' : 'Save'}</Text>
            </Pressable>

            {isSeries && (
              <Pressable
                style={styles.saveAltBtn}
                disabled={!canSubmit}
                onPress={handleSaveAndFuture}>
                <Text style={styles.saveAltText}>Save this & future occurrences</Text>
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
                      <Switch
                        value={repeatDraft.enabled}
                        onValueChange={(enabled) => setRepeatDraft((r) => ({ ...r, enabled }))}
                        trackColor={{ false: Palette.switchTrackOff, true: Palette.brand }}
                        ios_backgroundColor={Palette.switchTrackOff}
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
                          <View style={{ borderRadius: 12, overflow: 'hidden', backgroundColor: scheme.cardBackground, alignItems: 'center' }}>
                            <DateTimePicker
                              value={repeatDraft.endDate}
                              mode="date"
                              display="inline"
                              themeVariant={isDark ? 'dark' : 'light'}
                              accentColor={scheme.lineChart}
                              onChange={(_, d) => {
                                if (d) setRepeatDraft((r) => ({ ...r, endDate: d }));
                              }}
                            />
                          </View>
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
              <Pressable style={styles.dangerBtn} onPress={handleDeleteOnly}>
                <Ionicons name="trash-outline" size={18} color={Palette.spent} />
                <Text style={styles.dangerText}>Delete just this occurrence</Text>
              </Pressable>
              {isSeries && (
                <Pressable style={styles.dangerBtn} onPress={handleDeleteAndFuture}>
                  <Ionicons name="trash-bin-outline" size={18} color={Palette.spent} />
                  <Text style={styles.dangerText}>Delete this & all future</Text>
                </Pressable>
              )}
              {isSeries && (
                <Pressable style={styles.dangerBtn} onPress={handleDeleteEntireSeries}>
                  <Ionicons name="trash-bin-outline" size={18} color={Palette.spent} />
                  <Text style={styles.dangerText}>Delete entire series ({seriesCount} total)</Text>
                </Pressable>
              )}
            </View>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>

      {Platform.OS === 'ios' && (
        <InputAccessoryView nativeID={EDIT_NUMPAD_ACCESSORY_ID}>
          <View style={[styles.kbAccessory, { backgroundColor: scheme.surface, borderTopColor: scheme.border }]}>
            <Pressable
              onPress={() => Keyboard.dismiss()}
              hitSlop={10}
              style={styles.kbAccessoryBtn}>
              <Ionicons name="checkmark" size={22} color={Palette.brand} />
              <Text style={styles.kbAccessoryText}>Done</Text>
            </Pressable>
          </View>
        </InputAccessoryView>
      )}
    </Modal>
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
