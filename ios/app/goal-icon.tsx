import { FontAwesome5 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrightnessSlider, ColorWheel } from '@/components/color-picker-modal';
import { CATEGORY_ICONS } from '@/constants/category-icons';
import { Palette } from '@/constants/colors';
import { useGoalDraft } from '@/contexts/goal-draft-context';
import { useAppTheme } from '@/contexts/theme-context';
import { hexToHsv, hsvToHex } from '@/utils/color-conversion';

const COLUMNS = 5;

/** Full-screen icon + colour picker for a goal. The preview in the corner updates as you edit. */
export default function GoalIconScreen() {
  const router = useRouter();
  const { scheme } = useAppTheme();
  const { icon, color, setIcon, setColor } = useGoalDraft();
  const [tab, setTab] = useState<'icon' | 'color'>('icon');
  const [query, setQuery] = useState('');

  // The wheel and slider memoize their gesture handlers, so their callbacks can run from a stale
  // render. Keeping the live colour in a ref stops a drag on one control resetting the other.
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  const hsvRef = useRef(hsv);
  const applyHsv = (patch: Partial<{ h: number; s: number; v: number }>) => {
    const next = { ...hsvRef.current, ...patch };
    hsvRef.current = next;
    setHsv(next);
    setColor(hsvToHex(next.h, next.s, next.v));
  };

  const filtered = query.trim()
    ? CATEGORY_ICONS.filter((i) => i.includes(query.trim().toLowerCase().replace(/\s+/g, '-')))
    : CATEGORY_ICONS;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: scheme.background }]}>
      <View style={[styles.header, { borderBottomColor: scheme.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={[styles.headerBtn, { color: scheme.lineChart }]}>Done</Text>
        </Pressable>
        <Text style={[styles.title, { color: scheme.text }]}>Icon & color</Text>
        <View style={[styles.preview, { backgroundColor: color + '22', borderColor: color }]}>
          <FontAwesome5 name={icon as never} size={18} color={color} solid />
        </View>
      </View>

      <View style={[styles.tabs, { backgroundColor: scheme.toggleTrack }]}>
        {(['icon', 'color'] as const).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && { backgroundColor: scheme.background }]}>
            <Text style={[styles.tabText, { color: tab === t ? scheme.text : scheme.textMuted }]}>
              {t === 'icon' ? 'Icon' : 'Color'}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'color' ? (
        <View style={styles.colorPane}>
          <ColorWheel hue={hsv.h} sat={hsv.s} onChange={(h, s) => applyHsv({ h, s })} />
          <BrightnessSlider
            value={hsv.v}
            fullBrightnessColor={hsvToHex(hsv.h, hsv.s, 100)}
            onChange={(v) => applyHsv({ v })}
          />
        </View>
      ) : (
        <>
          <TextInput
            style={[styles.search, { backgroundColor: scheme.surface, color: scheme.text, borderColor: scheme.border }]}
            placeholder="Search icons…"
            placeholderTextColor={Palette.iconMuted}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="done"
          />
          <FlatList
            data={filtered as string[]}
            keyExtractor={(item) => item}
            numColumns={COLUMNS}
            style={{ flex: 1 }}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const active = item === icon;
              return (
                <Pressable
                  onPress={() => setIcon(item)}
                  style={[
                    styles.cell,
                    { backgroundColor: scheme.surface, borderColor: scheme.border },
                    active && { backgroundColor: color + '22', borderColor: color, borderWidth: 2 },
                  ]}>
                  <FontAwesome5 name={item as never} size={22} color={color} solid />
                </Pressable>
              );
            }}
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: { fontSize: 16, fontWeight: '600', minWidth: 44 },
  title: { fontSize: 17, fontWeight: '700' },
  preview: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabs: { flexDirection: 'row', borderRadius: 999, padding: 3, margin: 16 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 999 },
  tabText: { fontSize: 14, fontWeight: '600' },
  colorPane: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly', paddingBottom: 24 },
  search: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    borderWidth: StyleSheet.hairlineWidth,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  listContent: { paddingHorizontal: 14, paddingBottom: 24, gap: 4 },
  cell: {
    flex: 1,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    margin: 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
