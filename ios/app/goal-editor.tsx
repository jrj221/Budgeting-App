import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  formatAmountDisplay,
  formatCentsDisplay,
  sanitizeAmountDigits,
} from '@/components/add-transaction-card.presenter';
import { KeyboardDoneBar } from '@/components/keyboard-done-bar';
import { goalEditorStyles as styles } from '@/styles/goal-editor.styles';
import { CategoryColorPalette, isColorSchemeDark, Palette, pickNextCategoryColor } from '@/constants/colors';
import { useCategories } from '@/contexts/categories-context';
import { useAppTheme } from '@/contexts/theme-context';
import { useGoalDraft } from '@/contexts/goal-draft-context';
import { useGoals } from '@/contexts/goals-context';
import { computeGoalDerived, GoalCreationMode } from '@/utils/goal-calc';

const ACCESSORY_ID = 'goal-editor-done';

export default function GoalEditorScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { scheme } = useAppTheme();
  const isDark = isColorSchemeDark(scheme);
  const { categories, getCategory } = useCategories();
  const { goals, addGoal, updateGoal } = useGoals();
  const { icon, color, reset: resetDraft } = useGoalDraft();
  const goal = id ? (goals.find((g) => g.id === id) ?? null) : null;
  const isEditing = goal != null;

  const [name, setName] = useState('');
  const [targetDigits, setTargetDigits] = useState('');
  const [mode, setMode] = useState<GoalCreationMode>('fromWeeks');
  const [weeksDraft, setWeeksDraft] = useState('12');
  const [weeklyDollarsDraft, setWeeklyDollarsDraft] = useState('20');
  const targetInputRef = useRef<TextInput>(null);
  const initializedFor = useRef<string | null>(null);

  // Seed the form once per goal (or once for a new goal) — later list updates from sync polls
  // must not overwrite what is being typed.
  useEffect(() => {
    const key = id ?? 'new';
    if (initializedFor.current === key) return;
    if (id && !goal) return; // goals not hydrated yet
    initializedFor.current = key;
    if (goal) {
      const cat = getCategory(goal.categoryId);
      setName(goal.name);
      resetDraft(cat?.icon ?? 'flag', cat?.color ?? Palette.brand);
      setTargetDigits(String(goal.targetCents));
      setMode(goal.creationMode);
      setWeeksDraft(String(goal.weeksTarget));
      setWeeklyDollarsDraft(String(Math.round(goal.weeklyContributionCents / 100)));
    } else {
      const used = categories.map((c) => c.color);
      resetDraft('flag', pickNextCategoryColor(used.length ? used : CategoryColorPalette.slice()));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, goal]);

  const targetCents = parseInt(targetDigits || '0', 10);
  const weeksValue = parseInt(weeksDraft || '0', 10);
  const weeklyCentsValue = parseInt(weeklyDollarsDraft || '0', 10) * 100;
  const derived = computeGoalDerived({
    name,
    color,
    targetCents,
    mode,
    weeklyContributionCents: weeklyCentsValue,
    weeksTarget: weeksValue,
  });
  const canSave =
    name.trim().length > 0 &&
    targetCents > 0 &&
    (mode === 'noLimit' || (derived.weeks > 0 && derived.weeklyCents > 0));

  const handleSave = () => {
    if (!canSave) return;
    const draft = {
      name,
      color,
      icon,
      targetCents,
      mode,
      weeklyContributionCents: weeklyCentsValue,
      weeksTarget: weeksValue,
    };
    const result = isEditing ? updateGoal(goal!.id, draft) : addGoal(draft);
    if (result) router.back();
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: scheme.background }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, styles.screenHeader, { borderBottomColor: scheme.border }]}>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <Text style={[styles.headerLeft, { color: scheme.textMuted }]}>Cancel</Text>
          </Pressable>
          <Text style={[styles.headerTitle, { color: scheme.text }]}>{isEditing ? 'Edit goal' : 'New goal'}</Text>
          <View style={styles.headerRight} />
        </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}>
            <View style={styles.nameRow}>
              <Pressable
                onPress={() => router.push('/goal-icon' as never)}
                hitSlop={6}
                style={[styles.editColorBtn, { backgroundColor: color + '18' }]}>
                <FontAwesome5 name={icon as any} size={14} color={color} solid />
              </Pressable>
              <TextInput
                style={[styles.nameInput, { backgroundColor: scheme.surface, color: scheme.text }]}
                placeholder="Goal name (e.g. New laptop)"
                placeholderTextColor={scheme.textMuted}
                value={name}
                onChangeText={setName}
                returnKeyType="done"
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: scheme.textMuted }]}>Target amount</Text>
              <Pressable
                style={[styles.amountWrap, { backgroundColor: scheme.surface }]}
                onPress={() => targetInputRef.current?.focus()}>
                <Text style={[styles.amount, { color: scheme.text }, !targetDigits && styles.amountMuted]}>
                  {formatAmountDisplay(targetDigits)}
                </Text>
                <TextInput
                  ref={targetInputRef}
                  value={targetDigits}
                  onChangeText={(v) => setTargetDigits(sanitizeAmountDigits(v))}
                  keyboardType="number-pad"
                  keyboardAppearance={isDark ? 'dark' : 'light'}
                  style={styles.hiddenInput}
                  caretHidden
                  maxLength={9}
                  inputAccessoryViewID={ACCESSORY_ID}
                />
              </Pressable>
            </View>

            <View style={[styles.modeToggle, { backgroundColor: scheme.toggleTrack }]}>
              {(
                [
                  { id: 'fromWeeks', label: 'Deadline' },
                  { id: 'fromWeekly', label: 'Weekly' },
                  { id: 'noLimit', label: 'No limit' },
                ] as { id: GoalCreationMode; label: string }[]
              ).map((opt) => {
                const active = mode === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setMode(opt.id)}
                    style={[styles.modeBtn, active && styles.modeBtnActive, active && { backgroundColor: scheme.background }]}>
                    <Text numberOfLines={1} style={[styles.modeText, { color: scheme.textMuted }, active && [styles.modeTextActive, { color: scheme.text }]]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {mode === 'noLimit' ? (
              <Text style={[styles.hint, { color: scheme.textMuted }]}>Contribute whenever you like.</Text>
            ) : mode === 'fromWeeks' ? (
              <>
                <Text style={[styles.label, { color: scheme.textMuted }]}>Weeks until I want it</Text>
                <View style={styles.inputRow}>
                  <TextInput
                    style={[styles.numberInput, { backgroundColor: scheme.surface, color: scheme.text }]}
                    keyboardType="number-pad"
                    keyboardAppearance={isDark ? 'dark' : 'light'}
                    inputAccessoryViewID={ACCESSORY_ID}
                    value={weeksDraft}
                    onChangeText={(v) => setWeeksDraft(v.replace(/\D/g, ''))}
                    maxLength={4}
                  />
                  <Text style={{ color: scheme.textMuted }}>weeks</Text>
                </View>
                <View style={[styles.derivedCard, { backgroundColor: scheme.surface }]}>
                  <Text style={[styles.derivedTitle, { color: scheme.textMuted }]}>You&apos;ll need to save</Text>
                  <Text style={[styles.derivedValue, { color: scheme.text }]}>
                    {formatCentsDisplay(derived.weeklyCents)} / week
                  </Text>
                </View>
              </>
            ) : (
              <>
                <Text style={[styles.label, { color: scheme.textMuted }]}>Weekly contribution</Text>
                <View style={styles.inputRow}>
                  <Text style={{ color: scheme.textMuted }}>$</Text>
                  <TextInput
                    style={[styles.numberInput, { backgroundColor: scheme.surface, color: scheme.text }]}
                    keyboardType="number-pad"
                    keyboardAppearance={isDark ? 'dark' : 'light'}
                    inputAccessoryViewID={ACCESSORY_ID}
                    value={weeklyDollarsDraft}
                    onChangeText={(v) => setWeeklyDollarsDraft(v.replace(/\D/g, ''))}
                    maxLength={5}
                  />
                  <Text style={{ color: scheme.textMuted }}>/ week</Text>
                </View>
                <View style={[styles.derivedCard, { backgroundColor: scheme.surface }]}>
                  <Text style={[styles.derivedTitle, { color: scheme.textMuted }]}>You&apos;ll hit your target in</Text>
                  <Text style={[styles.derivedValue, { color: scheme.text }]}>{derived.weeks} weeks</Text>
                </View>
              </>
            )}

            <Pressable
              style={[styles.saveBtn, { backgroundColor: scheme.lineChart }, !canSave && styles.saveDisabled]}
              disabled={!canSave}
              onPress={handleSave}>
              <Text style={styles.saveText}>{isEditing ? 'Save changes' : 'Create goal'}</Text>
            </Pressable>
          </ScrollView>
      </KeyboardAvoidingView>

      <KeyboardDoneBar nativeID={ACCESSORY_ID} />
    </SafeAreaView>
  );
}
