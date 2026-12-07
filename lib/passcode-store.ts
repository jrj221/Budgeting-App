import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'budget.passcode';

// Native: Keychain via expo-secure-store. Web: localStorage (SecureStore isn't available there).
export async function getStoredPasscode(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(KEY) ?? null;
    return await SecureStore.getItemAsync(KEY);
  } catch {
    return null;
  }
}

export async function setStoredPasscode(passcode: string): Promise<void> {
  if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, passcode);
  else await SecureStore.setItemAsync(KEY, passcode);
}

export async function clearStoredPasscode(): Promise<void> {
  if (Platform.OS === 'web') globalThis.localStorage?.removeItem(KEY);
  else await SecureStore.deleteItemAsync(KEY);
}
