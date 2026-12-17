import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Palette } from '@/constants/colors';
import { usePasscode } from '@/contexts/passcode-context';
import { useAppTheme } from '@/contexts/theme-context';

/** Shown once per device until the shared passcode is entered. */
export function PasscodeScreen() {
  const { scheme } = useAppTheme();
  const { submit } = usePasscode();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async () => {
    setBusy(true);
    setError(null);
    const message = await submit(value);
    if (message) {
      setError(message);
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: scheme.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 14 }}>
        <Text style={{ color: scheme.text, fontSize: 28, fontWeight: '700' }}>Enter passcode</Text>
        <Text style={{ color: scheme.textMuted, fontSize: 15 }}>
          Enter the shared passcode to sync your budget. You only need to do this once on this device.
        </Text>
        <TextInput
          value={value}
          onChangeText={setValue}
          onSubmitEditing={onSubmit}
          placeholder="Passcode"
          placeholderTextColor={scheme.textMuted}
          secureTextEntry
          // Stops iOS from adding its "Passwords" suggestion bar above the keyboard, which resized
          // the screen on every keystroke.
          textContentType="oneTimeCode"
          autoComplete="off"
          importantForAutofill="no"
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          style={{
            color: scheme.text,
            backgroundColor: scheme.cardBackground,
            borderColor: scheme.border,
            borderWidth: 1,
            borderRadius: 12,
            padding: 14,
            fontSize: 16,
          }}
        />
        {error && <Text style={{ color: Palette.spent, fontSize: 14 }}>{error}</Text>}
        <Pressable
          onPress={onSubmit}
          disabled={busy}
          style={{ backgroundColor: Palette.brand, borderRadius: 12, padding: 14, alignItems: 'center' }}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>Unlock</Text>}
        </Pressable>
        <View />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
