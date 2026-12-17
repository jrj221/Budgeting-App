import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { styles as cardStyles } from '@/components/add-transaction-card.styles';
import { budgetEditorStyles as styles } from '@/components/budget-editor-sheet.styles';
import { Palette } from '@/constants/colors';
import { useCategories } from '@/contexts/categories-context';
import { useCategoryPick } from '@/contexts/category-pick-context';
import { useAppTheme } from '@/contexts/theme-context';

/** Pick a category for the transaction being added (alphabetical). */
export default function SelectCategoryScreen() {
  const router = useRouter();
  const { scheme } = useAppTheme();
  const { categories } = useCategories();
  const pick = useCategoryPick();

  const sorted = useMemo(
    () => categories.filter((c) => !c.isGoal).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
    [categories],
  );

  const select = (id: string | null) => {
    pick.choose(id);
    router.back();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: scheme.background }}>
      <View style={[styles.header, { paddingHorizontal: 20, paddingVertical: 12, borderBottomColor: scheme.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={[styles.headerLeft, { color: scheme.textMuted }]}>Cancel</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: scheme.text }]}>Select category</Text>
        <Pressable onPress={() => router.push('/edit-categories' as never)} hitSlop={10}>
          <Text style={[styles.headerRight, { color: scheme.lineChart }]}>Edit</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <View style={cardStyles.catGrid}>
          <Cell
            label="None"
            selected={pick.selectedId === null}
            onPress={() => select(null)}
            icon={<Ionicons name="ban" size={20} color={scheme.textMuted} />}
            tint={scheme.toggleTrack}
          />
          {sorted.map((cat) => (
            <Cell
              key={cat.id}
              label={cat.name}
              selected={pick.selectedId === cat.id}
              onPress={() => select(cat.id)}
              icon={<FontAwesome5 name={cat.icon as never} size={20} color={cat.color} solid />}
              tint={cat.color + '22'}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Cell({
  label,
  selected,
  onPress,
  icon,
  tint,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon: React.ReactNode;
  tint: string;
}) {
  const { scheme } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        cardStyles.catGridCell,
        { backgroundColor: scheme.surface, borderColor: scheme.border },
        selected && cardStyles.catGridCellSelected,
        selected && { backgroundColor: scheme.cardBackground },
      ]}>
      <View style={[cardStyles.catGridIcon, { backgroundColor: tint }]}>{icon}</View>
      <Text style={[cardStyles.catGridLabel, { color: scheme.text }]} numberOfLines={1}>
        {label}
      </Text>
      {selected && (
        <View style={cardStyles.catGridCheck}>
          <Ionicons name="checkmark-circle" size={16} color={Palette.brand} />
        </View>
      )}
    </Pressable>
  );
}
