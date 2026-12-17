import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedCollapse } from '@/components/animated-collapse';
import { isColorSchemeDark } from '@/constants/colors';
import { useCategories } from '@/contexts/categories-context';
import { useHistoryView } from '@/contexts/history-view-context';
import { useAppTheme } from '@/contexts/theme-context';
import { styles as historyStyles } from '@/styles/history.styles';

export default function HistoryFilterScreen() {
  const router = useRouter();
  const { scheme } = useAppTheme();
  const isDark = isColorSchemeDark(scheme);
  const { categories } = useCategories();
  const {
    searchQuery, setSearchQuery, selectedCategoryIds, setSelectedCategoryIds,
    dateStart, setDateStart, dateEnd, setDateEnd, clearFilters,
  } = useHistoryView();
  const [openPicker, setOpenPicker] = useState<'start' | 'end' | null>(null);
  // Which date the calendar edits; kept while it collapses so its content doesn't change mid-animation.
  const [pickerKind, setPickerKind] = useState<'start' | 'end'>('start');
  const openCalendar = (k: 'start' | 'end') => {
    setPickerKind(k);
    setOpenPicker(k);
  };

  const hasActiveFilters =
    searchQuery.trim().length > 0 || !!(selectedCategoryIds && selectedCategoryIds.size > 0) || !!dateStart || !!dateEnd;

  const toggleCategory = (id: string) => {
    setSelectedCategoryIds((prev) => {
      const next = new Set(prev ?? []);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: scheme.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { borderBottomColor: scheme.border }]}>
          {hasActiveFilters ? (
            <Pressable onPress={clearFilters} hitSlop={10}>
              <Text style={[styles.headerBtn, { color: scheme.textMuted }]}>Clear</Text>
            </Pressable>
          ) : (
            <View style={styles.headerBtn} />
          )}
          <Text style={[styles.title, { color: scheme.text }]}>Filter</Text>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <Text style={[styles.headerBtn, { color: scheme.lineChart, fontWeight: '700', textAlign: 'right' }]}>Done</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={[historyStyles.sheetScroll, { paddingTop: 24 }]} keyboardShouldPersistTaps="handled">
          <View>
            <Text style={[historyStyles.sheetSectionLabel, { color: scheme.text }]}>Search</Text>
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="e.g. groceries"
              placeholderTextColor={scheme.textMuted}
              style={[historyStyles.searchInput, { borderColor: scheme.border, backgroundColor: scheme.surface, color: scheme.text }]}
            />
          </View>

          <View>
            <Text style={[historyStyles.sheetSectionLabel, { color: scheme.text }]}>Date range</Text>
            <View style={historyStyles.dateRow}>
              <DateField label="From" value={dateStart} onPress={() => openCalendar('start')} onClear={() => setDateStart(null)} scheme={scheme} />
              <DateField label="To" value={dateEnd} onPress={() => openCalendar('end')} onClear={() => setDateEnd(null)} scheme={scheme} />
            </View>
            {/* Always mounted so the native calendar isn't rebuilt on every open (that flickered);
                the wrapper just animates its height. */}
            <AnimatedCollapse expanded={openPicker !== null} duration={320}>
              <View style={{ paddingTop: 10 }}>
                <View style={[historyStyles.calendarWrap, { backgroundColor: scheme.cardBackground, borderColor: scheme.border }]}>
                  <View style={styles.calendarHeader}>
                    <Text style={[styles.calendarTitle, { color: scheme.textMuted }]}>
                      {pickerKind === 'start' ? 'Start date' : 'End date'}
                    </Text>
                    <Pressable onPress={() => setOpenPicker(null)} hitSlop={10} accessibilityLabel="Close calendar">
                      <Ionicons name="close" size={22} color={scheme.textMuted} />
                    </Pressable>
                  </View>
                  <DateTimePicker
                    value={(pickerKind === 'start' ? dateStart : dateEnd) ?? new Date()}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'inline' : 'default'}
                    themeVariant={isDark ? 'dark' : 'light'}
                    accentColor={scheme.lineChart}
                    onChange={(_, d) => {
                      if (Platform.OS !== 'ios') setOpenPicker(null);
                      if (!d) return;
                      if (pickerKind === 'start') setDateStart(d);
                      else setDateEnd(d);
                    }}
                  />
                </View>
                {Platform.OS === 'ios' && (
                  <Pressable
                    onPress={() => setOpenPicker(null)}
                    style={[historyStyles.applyBtn, { backgroundColor: scheme.lineChart }]}>
                    <Text style={historyStyles.applyBtnText}>{pickerKind === 'start' ? 'Set start date' : 'Set end date'}</Text>
                  </Pressable>
                )}
              </View>
            </AnimatedCollapse>
          </View>

          <View>
            <Text style={[historyStyles.sheetSectionLabel, { color: scheme.text }]}>Categories</Text>
            <View style={historyStyles.chipRow}>
              {categories.map((cat) => {
                const active = selectedCategoryIds?.has(cat.id) ?? false;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => toggleCategory(cat.id)}
                    style={[
                      historyStyles.filterChip,
                      { borderColor: scheme.border, backgroundColor: scheme.surface },
                      active && { borderColor: scheme.lineChart, backgroundColor: scheme.lineChart },
                    ]}>
                    <FontAwesome5 name={cat.icon as never} size={11} color={active ? '#fff' : cat.color} solid />
                    <Text style={[historyStyles.filterChipText, { color: scheme.text }, active && historyStyles.filterChipTextActive]}>
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function DateField({
  label,
  value,
  onPress,
  onClear,
  scheme,
}: {
  label: string;
  value: Date | null;
  onPress: () => void;
  onClear: () => void;
  scheme: { border: string; surface: string; text: string; textMuted: string };
}) {
  return (
    <View style={historyStyles.dateField}>
      <Text style={[historyStyles.dateFieldLabel, { color: scheme.textMuted }]}>{label}</Text>
      <Pressable onPress={onPress} style={[historyStyles.dateFieldBtn, { borderColor: scheme.border, backgroundColor: scheme.surface }]}>
        <Text style={[historyStyles.dateFieldBtnText, { color: value ? scheme.text : scheme.textMuted }]}>
          {value ? value.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Any'}
        </Text>
        {value ? (
          <Pressable onPress={onClear} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color={scheme.textMuted} />
          </Pressable>
        ) : (
          <Ionicons name="chevron-forward" size={14} color={scheme.textMuted} />
        )}
      </Pressable>
    </View>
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
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  calendarTitle: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
});
