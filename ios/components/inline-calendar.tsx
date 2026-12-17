import DateTimePicker from '@react-native-community/datetimepicker';
import { StyleSheet, View } from 'react-native';

import { isColorSchemeDark } from '@/constants/colors';
import { useAppTheme } from '@/contexts/theme-context';

/**
 * The app's standard compact inline calendar (the size used on Add transaction): the native
 * inline picker scaled down to fit a card without clipping its sides, with room above for the
 * month header.
 */
export function InlineCalendar({
  value,
  onChange,
  maximumDate,
}: {
  value: Date;
  onChange: (d: Date) => void;
  maximumDate?: Date;
}) {
  const { scheme } = useAppTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: scheme.cardBackground, borderColor: scheme.border }]}>
      <View style={styles.scale}>
        <DateTimePicker
          value={value}
          mode="date"
          display="inline"
          themeVariant={isColorSchemeDark(scheme) ? 'dark' : 'light'}
          accentColor={scheme.lineChart}
          maximumDate={maximumDate}
          onChange={(_, d) => {
            if (d) onChange(d);
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 292,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
  },
  scale: {
    transform: [{ scale: 0.87 }],
    marginTop: -10,
  },
});
