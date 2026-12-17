import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SORT_LABELS, SORT_ORDER, useHistoryView } from '@/contexts/history-view-context';
import { useAppTheme } from '@/contexts/theme-context';

export default function HistorySortScreen() {
  const router = useRouter();
  const { scheme } = useAppTheme();
  const { sortMode, setSortMode } = useHistoryView();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: scheme.background }}>
      <View style={[styles.header, { borderBottomColor: scheme.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={[styles.headerBtn, { color: scheme.textMuted }]}>Back</Text>
        </Pressable>
        <Text style={[styles.title, { color: scheme.text }]}>Sort</Text>
        <View style={styles.headerBtn} />
      </View>
      <View style={{ paddingHorizontal: 20 }}>
        {SORT_ORDER.map((key) => {
          const active = sortMode === key;
          return (
            <Pressable
              key={key}
              onPress={() => {
                setSortMode(key);
                router.back();
              }}
              style={[styles.row, { borderBottomColor: scheme.border }]}>
              <Text style={[styles.rowText, { color: active ? scheme.lineChart : scheme.text }, active && { fontWeight: '700' }]}>
                {SORT_LABELS[key]}
              </Text>
              {active && <Ionicons name="checkmark" size={20} color={scheme.lineChart} />}
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: { fontSize: 16, minWidth: 50 },
  title: { fontSize: 17, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { fontSize: 16 },
});
