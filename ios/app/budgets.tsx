import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Category } from '@/components/add-transaction-card.presenter';
import { budgetEditorStyles as styles } from '@/components/budget-editor-sheet.styles';
import { KeyboardDoneBar } from '@/components/keyboard-done-bar';
import { TogglePill } from '@/components/toggle-pill';
import { Palette, pickNextCategoryColor } from '@/constants/colors';
import { useCategories } from '@/contexts/categories-context';
import { useGoalDraft } from '@/contexts/goal-draft-context';
import { useAppTheme } from '@/contexts/theme-context';
import { BudgetCardView, useBudgetCardView } from '@/hooks/use-budget-card-view';

const ACCESSORY_ID = 'budget-editor-done';

const VIEW_LABELS: Record<BudgetCardView, string> = {
  bar: 'Progress Bar',
  fill: 'Fill',
};

type PendingIconEdit = { kind: 'edit'; id: string } | { kind: 'new' } | null;

/** Budget categories screen: weekly/monthly limits plus per-category icon and colour. */
export default function BudgetsScreen() {
  const router = useRouter();
  const { tour } = useLocalSearchParams<{ tour?: string }>();
  const tourMode = tour === '1';
  const { scheme } = useAppTheme();
  const [view, setView] = useBudgetCardView();
  const draft = useGoalDraft();
  const {
    categories,
    addCategory,
    deleteCategory,
    renameCategory,
    setCategoryColor,
    setCategoryIcon,
    setCategoryBudget,
    updateCategory,
  } = useCategories();

  // Icon/colour are edited on the shared /goal-icon screen; remember which row asked for it and
  // apply the result when this screen regains focus.
  const pending = useRef<PendingIconEdit>(null);
  const [newIcon, setNewIcon] = useState('tag');
  const [newColor, setNewColor] = useState<string>(() => pickNextCategoryColor(categories.map((c) => c.color)));

  const pickIcon = (target: Exclude<PendingIconEdit, null>, icon: string, color: string) => {
    pending.current = target;
    draft.reset(icon, color);
    router.push('/goal-icon' as never);
  };

  // Latest values for the focus handler below, which must only run on focus (not whenever the
  // draft changes, or it would consume `pending` the moment pickIcon resets the draft).
  const latest = useRef({ draft, categories, setCategoryIcon, setCategoryColor });
  useEffect(() => {
    latest.current = { draft, categories, setCategoryIcon, setCategoryColor };
  });

  useFocusEffect(
    useCallback(() => {
      const p = pending.current;
      pending.current = null;
      if (!p) return;
      const { draft: d, categories: cats, setCategoryIcon: setIcon, setCategoryColor: setColor } = latest.current;
      if (p.kind === 'new') {
        setNewIcon(d.icon);
        setNewColor(d.color);
        return;
      }
      const cat = cats.find((c) => c.id === p.id);
      if (!cat) return;
      if (d.icon !== cat.icon) setIcon(p.id, d.icon);
      if (d.color !== cat.color) setColor(p.id, d.color);
    }, []),
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: scheme.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingHorizontal: 20, paddingVertical: 12, borderBottomColor: scheme.border }]}>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <Text style={[styles.headerLeft, { color: scheme.textMuted }]}>{tourMode ? 'Later' : 'Back'}</Text>
          </Pressable>
          <Text style={[styles.headerTitle, { color: scheme.text }]}>Budget</Text>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <Text style={[styles.headerRight, { color: scheme.lineChart }]}>{tourMode ? '' : 'Done'}</Text>
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <View style={[viewToggleStyles.track, { backgroundColor: scheme.toggleTrack }]}>
            {(Object.keys(VIEW_LABELS) as BudgetCardView[]).map((v) => {
              const active = view === v;
              return (
                <Pressable
                  key={v}
                  onPress={() => setView(v)}
                  style={[viewToggleStyles.btn, active && [viewToggleStyles.btnActive, { backgroundColor: scheme.background }]]}>
                  <Text
                    style={[
                      viewToggleStyles.text,
                      { color: scheme.textMuted },
                      active && [viewToggleStyles.textActive, { color: scheme.text }],
                    ]}>
                    {VIEW_LABELS[v]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.list}>
            {categories
              .filter((c) => !c.isGoal && !c.isFund)
              .map((cat) => (
                <CategoryRow
                  key={cat.id}
                  category={cat}
                  onPickIcon={() => pickIcon({ kind: 'edit', id: cat.id }, cat.icon, cat.color)}
                  onRename={renameCategory}
                  onDelete={deleteCategory}
                  onSetBudget={setCategoryBudget}
                  onUpdate={updateCategory}
                />
              ))}

            <AddCategoryRow
              icon={newIcon}
              color={newColor}
              onPickIcon={() => pickIcon({ kind: 'new' }, newIcon, newColor)}
              onAdd={(name, rollover) => {
                const added = addCategory(name, newColor, false, newIcon);
                if (added) {
                  if (rollover.enabled) {
                    updateCategory(added.id, {
                      rollover: true,
                      rolloverMaxCents: rollover.maxCents,
                      rolloverStart: new Date().toISOString(),
                    });
                  }
                  setNewIcon('tag');
                  setNewColor(pickNextCategoryColor([...categories.map((c) => c.color), newColor]));
                }
              }}
            />
          </View>

          {tourMode && (
            <Pressable style={[styles.primaryBtn, { backgroundColor: scheme.lineChart }]} onPress={() => router.back()}>
              <Text style={styles.primaryText}>Save and continue</Text>
            </Pressable>
          )}
          {tourMode && (
            <Pressable style={styles.skipBtn} onPress={() => router.back()}>
              <Text style={styles.skipText}>Skip — set this up later</Text>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <KeyboardDoneBar nativeID={ACCESSORY_ID} />
    </SafeAreaView>
  );
}

const dollarsToCents = (raw: string): number | null => {
  const dollars = parseInt(raw.replace(/\D/g, ''), 10);
  return Number.isFinite(dollars) && dollars > 0 ? dollars * 100 : null;
};
const centsToDraft = (cents: number | null | undefined) => (cents != null ? String(Math.round(cents / 100)) : '');

function CategoryRow({
  category,
  onPickIcon,
  onRename,
  onDelete,
  onSetBudget,
  onUpdate,
}: {
  category: Category;
  onPickIcon: () => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onSetBudget: (id: string, weeklyCents: number | null, monthlyOverrideCents: number | null) => void;
  onUpdate: (id: string, patch: Partial<Category>) => void;
}) {
  const { scheme } = useAppTheme();
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(category.name);
  // Monthly defaults to weekly × 4 whenever it isn't set, and stays editable.
  const effectiveMonthly = category.monthlyOverrideCents ?? (category.weeklyBudgetCents != null ? category.weeklyBudgetCents * 4 : null);
  const [weeklyDraft, setWeeklyDraft] = useState(centsToDraft(category.weeklyBudgetCents));
  const [monthlyDraft, setMonthlyDraft] = useState(centsToDraft(effectiveMonthly));
  const [maxDraft, setMaxDraft] = useState(centsToDraft(category.rolloverMaxCents));

  useEffect(() => {
    setDraftName(category.name);
    setWeeklyDraft(centsToDraft(category.weeklyBudgetCents));
    setMonthlyDraft(centsToDraft(effectiveMonthly));
    setMaxDraft(centsToDraft(category.rolloverMaxCents));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category.id, category.name, category.weeklyBudgetCents, category.monthlyOverrideCents, category.rolloverMaxCents]);

  const commitName = () => {
    setEditingName(false);
    if (draftName.trim() && draftName.trim() !== category.name) onRename(category.id, draftName.trim());
    else setDraftName(category.name);
  };

  const commitWeekly = (raw: string) => {
    const weekly = dollarsToCents(raw);
    const wasAuto =
      category.monthlyOverrideCents == null ||
      (category.weeklyBudgetCents != null && category.monthlyOverrideCents === category.weeklyBudgetCents * 4);
    const monthly = wasAuto ? (weekly != null ? weekly * 4 : null) : category.monthlyOverrideCents;
    onSetBudget(category.id, weekly, monthly);
  };

  const commitMonthly = (raw: string) => {
    const monthly = dollarsToCents(raw) ?? (category.weeklyBudgetCents != null ? category.weeklyBudgetCents * 4 : null);
    onSetBudget(category.id, category.weeklyBudgetCents, monthly);
  };

  const inputStyle = [styles.budgetInput, { backgroundColor: scheme.surface, color: scheme.text, borderColor: scheme.border }];

  return (
    <View style={[styles.catRow, { backgroundColor: scheme.surface }]}>
      <View style={styles.catRowTop}>
        <Pressable onPress={onPickIcon} hitSlop={6} style={[styles.editColorBtn, { backgroundColor: category.color + '22' }]}>
          <FontAwesome5 name={category.icon as never} size={14} color={category.color} solid />
        </Pressable>
        {editingName ? (
          <TextInput
            style={[styles.catNameInput, { color: scheme.text, borderBottomColor: scheme.lineChart }]}
            value={draftName}
            onChangeText={setDraftName}
            placeholderTextColor={scheme.textMuted}
            autoFocus
            onBlur={commitName}
            onSubmitEditing={commitName}
            returnKeyType="done"
          />
        ) : (
          <Pressable style={{ flex: 1 }} onPress={() => setEditingName(true)}>
            <Text style={[styles.catName, { color: scheme.text }]}>{category.name}</Text>
          </Pressable>
        )}
        <Pressable style={styles.iconBtn} onPress={() => onDelete(category.id)} hitSlop={6}>
          <Ionicons name="trash-outline" size={18} color={Palette.spent} />
        </Pressable>
      </View>

      <View style={styles.budgetRow}>
        <Text style={[styles.budgetLabel, { color: scheme.textMuted }]}>Weekly</Text>
        <TextInput
          style={inputStyle}
          keyboardType="number-pad"
          inputAccessoryViewID={ACCESSORY_ID}
          placeholder="$"
          placeholderTextColor={scheme.textMuted}
          value={weeklyDraft ? `$${weeklyDraft}` : ''}
          onChangeText={(v) => setWeeklyDraft(v.replace(/\D/g, ''))}
          onEndEditing={() => commitWeekly(weeklyDraft)}
        />
      </View>

      <View style={styles.budgetRow}>
        <Text style={[styles.budgetLabel, { color: scheme.textMuted }]}>Monthly</Text>
        <TextInput
          style={inputStyle}
          keyboardType="number-pad"
          inputAccessoryViewID={ACCESSORY_ID}
          placeholder="$"
          placeholderTextColor={scheme.textMuted}
          value={monthlyDraft ? `$${monthlyDraft}` : ''}
          onChangeText={(v) => setMonthlyDraft(v.replace(/\D/g, ''))}
          onEndEditing={() => commitMonthly(monthlyDraft)}
        />
      </View>

      <View style={[styles.budgetRow, { justifyContent: 'space-between' }]}>
        <Text numberOfLines={1} style={[styles.budgetLabel, { color: scheme.textMuted, width: undefined, flex: 1 }]}>Allow rollover</Text>
        <TogglePill
          value={!!category.rollover}
          onValueChange={(on) =>
            onUpdate(category.id, on ? { rollover: true, rolloverStart: new Date().toISOString() } : { rollover: false })
          }
        />
      </View>
      {category.rollover && (
        <View style={styles.budgetRow}>
          <Text numberOfLines={1} style={[styles.budgetLabel, { color: scheme.textMuted, width: undefined }]}>Max Rollover</Text>
          <TextInput
            style={inputStyle}
            keyboardType="number-pad"
            inputAccessoryViewID={ACCESSORY_ID}
            placeholder="No max"
            placeholderTextColor={scheme.textMuted}
            value={maxDraft ? `$${maxDraft}` : ''}
            onChangeText={(v) => setMaxDraft(v.replace(/\D/g, ''))}
            onEndEditing={() => onUpdate(category.id, { rolloverMaxCents: dollarsToCents(maxDraft) })}
          />
        </View>
      )}
    </View>
  );
}

function AddCategoryRow({
  icon,
  color,
  onPickIcon,
  onAdd,
}: {
  icon: string;
  color: string;
  onPickIcon: () => void;
  onAdd: (name: string, rollover: { enabled: boolean; maxCents: number | null }) => void;
}) {
  const { scheme } = useAppTheme();
  const [name, setName] = useState('');
  const [rollover, setRollover] = useState(false);
  const [maxDraft, setMaxDraft] = useState('');
  const trimmed = name.trim();
  const canAdd = trimmed.length > 0;

  const submit = () => {
    if (!canAdd) return;
    onAdd(trimmed, { enabled: rollover, maxCents: dollarsToCents(maxDraft) });
    setName('');
    setRollover(false);
    setMaxDraft('');
  };

  return (
    <View style={[styles.addColumn, { backgroundColor: scheme.surface, borderColor: scheme.border }]}>
      <View style={styles.addColumnHeader}>
        <Pressable onPress={onPickIcon} hitSlop={6} style={[styles.editColorBtn, { backgroundColor: color + '22' }]}>
          <FontAwesome5 name={icon as never} size={14} color={color} solid />
        </Pressable>
        <Text style={[styles.addColumnTitle, { color: scheme.text }]}>Add a budget</Text>
      </View>
      <TextInput
        style={[styles.addColumnInput, { backgroundColor: scheme.background, color: scheme.text, borderColor: scheme.border }]}
        placeholder="Budget name"
        placeholderTextColor={scheme.textMuted}
        value={name}
        onChangeText={setName}
        onSubmitEditing={submit}
        returnKeyType="done"
      />
      <View style={[styles.budgetRow, { justifyContent: 'space-between' }]}>
        <Text numberOfLines={1} style={[styles.budgetLabel, { color: scheme.textMuted, width: undefined, flex: 1 }]}>Allow rollover</Text>
        <TogglePill value={rollover} onValueChange={setRollover} />
      </View>
      {rollover && (
        <View style={styles.budgetRow}>
          <Text numberOfLines={1} style={[styles.budgetLabel, { color: scheme.textMuted, width: undefined }]}>Max Rollover</Text>
          <TextInput
            style={[styles.budgetInput, { backgroundColor: scheme.background, color: scheme.text, borderColor: scheme.border }]}
            keyboardType="number-pad"
            inputAccessoryViewID={ACCESSORY_ID}
            placeholder="No max"
            placeholderTextColor={scheme.textMuted}
            value={maxDraft ? `$${maxDraft}` : ''}
            onChangeText={(v) => setMaxDraft(v.replace(/\D/g, ''))}
          />
        </View>
      )}
      <View style={styles.addColumnFooter}>
        <Pressable
          onPress={submit}
          disabled={!canAdd}
          style={[styles.addBtn, { backgroundColor: scheme.lineChart }, !canAdd && styles.addBtnDisabled]}>
          <Text style={styles.addBtnText}>Add</Text>
        </Pressable>
      </View>
    </View>
  );
}

const viewToggleStyles = {
  track: { flexDirection: 'row' as const, borderRadius: 999, padding: 3, marginBottom: 12 },
  btn: { flex: 1, paddingVertical: 8, alignItems: 'center' as const, borderRadius: 999 },
  btnActive: {
    shadowColor: Palette.shadow,
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  text: { fontSize: 13, fontWeight: '600' as const },
  textActive: { fontWeight: '700' as const },
};
