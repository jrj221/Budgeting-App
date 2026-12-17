import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Category } from '@/components/add-transaction-card.presenter';
import { budgetEditorStyles as styles } from '@/components/budget-editor-sheet.styles';
import { Palette, pickNextCategoryColor } from '@/constants/colors';
import { useCategories } from '@/contexts/categories-context';
import { useGoalDraft } from '@/contexts/goal-draft-context';
import { useAppTheme } from '@/contexts/theme-context';

type Pending = { kind: 'edit'; id: string } | { kind: 'new' } | null;

/** Rename (tap the underlined name), re-icon, delete and add categories. */
export default function EditCategoriesScreen() {
  const router = useRouter();
  const { scheme } = useAppTheme();
  const draft = useGoalDraft();
  const { categories, addCategory, deleteCategory, renameCategory, setCategoryIcon, setCategoryColor } = useCategories();

  const sorted = useMemo(
    () =>
      categories
        .filter((c) => !c.isGoal && !c.isFund)
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
    [categories],
  );

  const pending = useRef<Pending>(null);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('tag');
  const [newColor, setNewColor] = useState<string>(() => pickNextCategoryColor(categories.map((c) => c.color)));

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

  const canAdd = newName.trim().length > 0;
  const submit = () => {
    if (!canAdd) return;
    const created = addCategory(newName.trim(), newColor, false, newIcon);
    if (!created) {
      Alert.alert('Pick a different name', 'A budget, goal or fund with that name already exists.');
      return;
    }
    setNewName('');
    setNewIcon('tag');
    setNewColor(pickNextCategoryColor([...categories.map((c) => c.color), newColor]));
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: scheme.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingHorizontal: 20, paddingVertical: 12, borderBottomColor: scheme.border }]}>
          <View style={{ width: 50 }} />
          <Text style={[styles.headerTitle, { color: scheme.text }]}>Edit categories</Text>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <Text style={[styles.headerRight, { color: scheme.lineChart }]}>Done</Text>
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
          <View style={styles.list}>
            {sorted.map((cat) => (
              <Row
                key={cat.id}
                cat={cat}
                onPickIcon={() => pickIcon({ kind: 'edit', id: cat.id }, cat.icon, cat.color)}
                onRename={renameCategory}
                onDelete={() => deleteCategory(cat.id)}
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
                <Text style={[styles.addColumnTitle, { color: scheme.text }]}>Add a category</Text>
              </View>
              <TextInput
                style={[styles.addColumnInput, { backgroundColor: scheme.background, color: scheme.text, borderColor: scheme.border }]}
                placeholder="Category name"
                placeholderTextColor={scheme.textMuted}
                value={newName}
                onChangeText={setNewName}
                onSubmitEditing={submit}
                returnKeyType="done"
              />
              <View style={styles.addColumnFooter}>
                <Pressable
                  onPress={submit}
                  disabled={!canAdd}
                  style={[styles.addBtn, { backgroundColor: scheme.lineChart }, !canAdd && styles.addBtnDisabled]}>
                  <Text style={styles.addBtnText}>Add</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Row({
  cat,
  onPickIcon,
  onRename,
  onDelete,
}: {
  cat: Category;
  onPickIcon: () => void;
  onRename: (id: string, name: string) => void;
  onDelete: () => void;
}) {
  const { scheme } = useAppTheme();
  const [name, setName] = useState(cat.name);
  useEffect(() => setName(cat.name), [cat.name]);

  return (
    <View style={[styles.catRow, { backgroundColor: scheme.surface }]}>
      <View style={styles.catRowTop}>
        <Pressable onPress={onPickIcon} hitSlop={6} style={[styles.editColorBtn, { backgroundColor: cat.color + '22' }]}>
          <FontAwesome5 name={cat.icon as never} size={14} color={cat.color} solid />
        </Pressable>
        {/* Underlined to show the name is tappable and editable. */}
        <TextInput
          style={{
            flex: 1,
            fontSize: 16,
            fontWeight: '600',
            color: scheme.text,
            paddingVertical: 6,
            textDecorationLine: 'underline',
            textDecorationColor: scheme.textMuted,
          }}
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
    </View>
  );
}
