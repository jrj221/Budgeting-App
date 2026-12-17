import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Category, generateId } from '@/components/add-transaction-card.presenter';
import { AmountInput } from '@/components/amount-input';
import { budgetEditorStyles as styles } from '@/components/budget-editor-sheet.styles';
import { KeyboardDoneBar } from '@/components/keyboard-done-bar';
import { TogglePill } from '@/components/toggle-pill';
import { Palette, pickNextCategoryColor } from '@/constants/colors';
import { useCategories } from '@/contexts/categories-context';
import { useGoalDraft } from '@/contexts/goal-draft-context';
import { useAppTheme } from '@/contexts/theme-context';
import { useTransactions } from '@/contexts/transactions-context';
import { computeFundBalanceCents } from '@/utils/budget-calc';

type Pending = { kind: 'edit'; id: string } | { kind: 'new' } | null;

/** Manage funds: rename, change icon or amount, delete, and add new ones. */
export default function FundsScreen() {
  const router = useRouter();
  const { scheme } = useAppTheme();
  const draft = useGoalDraft();
  const { categories, addFund, updateCategory, renameCategory, setCategoryIcon, setCategoryColor, deleteCategory } =
    useCategories();
  const { transactions, addTransactions } = useTransactions();

  const funds = useMemo(() => categories.filter((c) => c.isFund), [categories]);

  const pending = useRef<Pending>(null);
  const [newIcon, setNewIcon] = useState('piggy-bank');
  const [newColor, setNewColor] = useState<string>(() => pickNextCategoryColor(categories.map((c) => c.color)));
  const [newName, setNewName] = useState('');
  const [newDigits, setNewDigits] = useState('');
  const [newIsIncome, setNewIsIncome] = useState(false);

  const pickIcon = (target: Exclude<Pending, null>, icon: string, color: string) => {
    pending.current = target;
    draft.reset(icon, color);
    router.push('/goal-icon' as never);
  };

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

  const createFund = () => {
    const name = newName.trim();
    if (!name) return;
    const cents = parseInt(newDigits || '0', 10);
    // As income, the amount arrives as an earned transaction (so it also raises the balance) and
    // that transaction is what funds the fund; otherwise it's money already in the balance.
    const asIncome = newIsIncome && cents > 0;
    const created = addFund(name, asIncome ? 0 : cents, newColor);
    if (!created) {
      Alert.alert('Pick a different name', 'A budget, goal or fund with that name already exists.');
      return;
    }
    setCategoryIcon(created.id, newIcon);
    if (asIncome) {
      addTransactions([
        {
          id: generateId('tx'),
          seriesId: null,
          mode: 'earned',
          amountCents: cents,
          title: name,
          date: new Date().toISOString(),
          categoryId: created.id,
        },
      ]);
    }
    setNewName('');
    setNewDigits('');
    setNewIsIncome(false);
    setNewIcon('piggy-bank');
    setNewColor(pickNextCategoryColor([...categories.map((c) => c.color), newColor]));
  };

  const confirmDelete = (cat: Category) =>
    Alert.alert(`Delete "${cat.name}"?`, 'The fund is removed. Transactions logged against it are kept.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteCategory(cat.id) },
    ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: scheme.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingHorizontal: 20, paddingVertical: 12, borderBottomColor: scheme.border }]}>
          <View style={{ width: 50 }} />
          <Text style={[styles.headerTitle, { color: scheme.text }]}>Funds</Text>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <Text style={[styles.headerRight, { color: scheme.lineChart }]}>Done</Text>
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
          <View style={styles.list}>
            {funds.map((cat) => (
              <FundRow
                key={cat.id}
                cat={cat}
                balance={computeFundBalanceCents(transactions, cat)}
                onPickIcon={() => pickIcon({ kind: 'edit', id: cat.id }, cat.icon, cat.color)}
                onRename={renameCategory}
                onSetBalance={(balance) =>
                  // Keep logged activity; move the starting amount so the balance equals what was typed.
                  updateCategory(cat.id, {
                    fundDepositedCents: Math.max(
                      0,
                      balance - (computeFundBalanceCents(transactions, cat) - (cat.fundDepositedCents ?? 0)),
                    ),
                  })
                }
                onDelete={() => confirmDelete(cat)}
              />
            ))}

            <View style={[styles.addColumn, { backgroundColor: scheme.surface, borderColor: scheme.border }]}>
              <View style={styles.addColumnHeader}>
                <Pressable
                  onPress={() => pickIcon({ kind: 'new' }, newIcon, newColor)}
                  hitSlop={6}
                  style={[styles.editColorBtn, { backgroundColor: newColor + '22' }]}>
                  <FontAwesome5 name={newIcon as never} size={14} color={newColor} solid />
                </Pressable>
                <Text style={[styles.addColumnTitle, { color: scheme.text }]}>Add a fund</Text>
              </View>
              <TextInput
                style={[styles.addColumnInput, { backgroundColor: scheme.background, color: scheme.text, borderColor: scheme.border }]}
                placeholder="Fund name"
                placeholderTextColor={scheme.textMuted}
                value={newName}
                onChangeText={setNewName}
                returnKeyType="done"
              />
              <AmountInput
                digits={newDigits}
                onChangeDigits={setNewDigits}
                accessoryViewId="funds-done"
                wrapStyle={{ backgroundColor: scheme.background, borderRadius: 12, paddingVertical: 10, alignItems: 'center' }}
                textStyle={{ fontSize: 24, fontWeight: '700', color: scheme.text }}
                placeholderStyle={{ color: scheme.textMuted }}
              />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 }}>
                <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: scheme.text }}>Count as new income</Text>
                <TogglePill value={newIsIncome} onValueChange={setNewIsIncome} accessibilityLabel="Count as new income" />
              </View>
              <View style={styles.addColumnFooter}>
                <Pressable
                  onPress={createFund}
                  disabled={!newName.trim()}
                  style={[styles.addBtn, { backgroundColor: scheme.lineChart }, !newName.trim() && styles.addBtnDisabled]}>
                  <Text style={styles.addBtnText}>Add</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <KeyboardDoneBar />
    </SafeAreaView>
  );
}

function FundRow({
  cat,
  balance,
  onPickIcon,
  onRename,
  onSetBalance,
  onDelete,
}: {
  cat: Category;
  balance: number;
  onPickIcon: () => void;
  onRename: (id: string, name: string) => void;
  onSetBalance: (balanceCents: number) => void;
  onDelete: () => void;
}) {
  const { scheme } = useAppTheme();
  const [name, setName] = useState(cat.name);
  const [digits, setDigits] = useState(String(Math.max(0, balance)));

  useEffect(() => setName(cat.name), [cat.name]);
  useEffect(() => setDigits(String(Math.max(0, balance))), [balance]);

  return (
    <View style={[styles.catRow, { backgroundColor: scheme.surface }]}>
      <View style={styles.catRowTop}>
        <Pressable onPress={onPickIcon} hitSlop={6} style={[styles.editColorBtn, { backgroundColor: cat.color + '22' }]}>
          <FontAwesome5 name={cat.icon as never} size={14} color={cat.color} solid />
        </Pressable>
        <TextInput
          style={{ flex: 1, fontSize: 16, fontWeight: '600', color: scheme.text, paddingVertical: 6 }}
          value={name}
          onChangeText={setName}
          onEndEditing={() => {
            const t = name.trim();
            if (t && t !== cat.name) onRename(cat.id, t);
            else setName(cat.name);
          }}
          returnKeyType="done"
        />
        <Pressable style={styles.iconBtn} onPress={onDelete} hitSlop={6}>
          <Ionicons name="trash-outline" size={18} color={Palette.spent} />
        </Pressable>
      </View>
      <AmountInput
        digits={digits}
        onChangeDigits={setDigits}
        onBlur={() => onSetBalance(parseInt(digits || '0', 10))}
        accessoryViewId="funds-done"
        wrapStyle={{ backgroundColor: scheme.background, borderRadius: 12, paddingVertical: 10, alignItems: 'center' }}
        textStyle={{ fontSize: 22, fontWeight: '700', color: scheme.text }}
        placeholderStyle={{ color: scheme.textMuted }}
      />
    </View>
  );
}
