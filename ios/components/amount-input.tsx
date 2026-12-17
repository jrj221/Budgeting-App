import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, TextInput, TextStyle, View, ViewStyle } from 'react-native';

import { formatAmountDisplay, sanitizeAmountDigits } from '@/components/add-transaction-card.presenter';
import { isColorSchemeDark } from '@/constants/colors';
import { useAppTheme } from '@/contexts/theme-context';

type AmountInputProps = {
  digits: string;
  onChangeDigits: (digits: string) => void;
  accessoryViewId: string;
  autoFocus?: boolean;
  onBlur?: () => void;
  wrapStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  placeholderStyle?: StyleProp<TextStyle>;
};

export function AmountInput({
  digits,
  onChangeDigits,
  accessoryViewId,
  autoFocus,
  onBlur,
  wrapStyle,
  textStyle,
  placeholderStyle,
}: AmountInputProps) {
  const inputRef = useRef<TextInput>(null);
  const { scheme } = useAppTheme();
  const isDark = isColorSchemeDark(scheme);
  const [focused, setFocused] = useState(false);
  const [caretOn, setCaretOn] = useState(true);

  // Blinking caret while the hidden input has focus.
  useEffect(() => {
    if (!focused) return;
    setCaretOn(true);
    const id = setInterval(() => setCaretOn((v) => !v), 530);
    return () => clearInterval(id);
  }, [focused]);

  const fontSize = StyleSheet.flatten(textStyle)?.fontSize ?? 24;

  return (
    <Pressable style={wrapStyle} onPress={() => inputRef.current?.focus()}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={[textStyle, !digits && !focused && placeholderStyle, focused && { color: scheme.lineChart }]}>
          {formatAmountDisplay(digits)}
        </Text>
        {focused && (
          <View
            style={{
              width: 2,
              height: fontSize * 1.05,
              marginLeft: 2,
              borderRadius: 1,
              backgroundColor: scheme.lineChart,
              opacity: caretOn ? 1 : 0,
            }}
          />
        )}
      </View>
      <TextInput
        ref={inputRef}
        value={digits}
        onChangeText={(v) => onChangeDigits(sanitizeAmountDigits(v))}
        keyboardType="number-pad"
        keyboardAppearance={isDark ? 'dark' : 'light'}
        style={{ position: 'absolute', opacity: 0, height: 1, width: 1 }}
        caretHidden
        maxLength={9}
        inputAccessoryViewID={accessoryViewId}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          onBlur?.();
        }}
      />
    </Pressable>
  );
}
