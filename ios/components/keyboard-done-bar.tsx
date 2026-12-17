import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/contexts/theme-context';

/**
 * "Done" bar pinned directly above the keyboard (number pads have no return key). Drawn by the
 * app rather than as a native input accessory so it appears reliably on any screen; render it as
 * a direct child of a full-screen container. Its position is computed from where the keyboard
 * actually starts on screen versus where this container ends, so tab bars and safe-area insets
 * don't push it up. A strip of the bar's colour continues under it to cover the keyboard's
 * rounded top corners. The `nativeID` prop is kept for call-site compatibility and is unused.
 */
export function KeyboardDoneBar(_props: { nativeID?: string }) {
  const { scheme } = useAppTheme();
  const [keyboardTop, setKeyboardTop] = useState<number | null>(null);
  const [containerBottom, setContainerBottom] = useState(0);
  const ref = useRef<View>(null);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, (e) => {
      ref.current?.measureInWindow((_x, y, _w, h) => setContainerBottom(y + h));
      setKeyboardTop(e.endCoordinates.screenY);
    });
    const hide = Keyboard.addListener(hideEvt, () => setKeyboardTop(null));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const bottom = keyboardTop == null ? 0 : Math.max(0, containerBottom - keyboardTop);

  return (
    <View ref={ref} style={StyleSheet.absoluteFill} pointerEvents="box-none" collapsable={false}>
      {keyboardTop != null && (
        <View style={[styles.wrap, { bottom }]} pointerEvents="box-none">
          <View style={[styles.bar, { backgroundColor: scheme.surface, borderTopColor: scheme.border }]}>
            <Pressable onPressIn={() => Keyboard.dismiss()} hitSlop={10} style={styles.btn}>
              <Ionicons name="checkmark" size={22} color={scheme.lineChart} />
              <Text style={[styles.text, { color: scheme.lineChart }]}>Done</Text>
            </Pressable>
          </View>
          <View style={[styles.cornerCover, { backgroundColor: scheme.surface }]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, zIndex: 100 },
  bar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6 },
  text: { fontSize: 16, fontWeight: '600' },
  cornerCover: { position: 'absolute', left: 0, right: 0, bottom: -18, height: 18 },
});
