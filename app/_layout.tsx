import { Stack } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { Modal } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ReactNode } from 'react';
import 'react-native-reanimated';

import { ScreenTourOverlay } from '@/components/screen-tour-overlay';
import { WelcomeScreen } from '@/components/welcome-screen';
import { PasscodeScreen } from '@/components/passcode-screen';
import { BudgetPreferencesProvider } from '@/contexts/budget-preferences-context';
import { CategoriesProvider } from '@/contexts/categories-context';
import { GoalsProvider } from '@/contexts/goals-context';
import { OnboardingProvider, useOnboarding } from '@/contexts/onboarding-context';
import { PasscodeProvider, usePasscode } from '@/contexts/passcode-context';
import { ScreenTourProvider } from '@/contexts/screen-tour-context';
import { AppThemeProvider } from '@/contexts/theme-context';
import { TransactionsProvider } from '@/contexts/transactions-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { StorageProvider } from '@/storage/storage-provider';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AppThemeProvider>
          <PasscodeProvider>
            <PasscodeGate>
              <BudgetPreferencesProvider>
                <StorageProvider>
                  <OnboardingProvider>
                    <CategoriesProvider>
                      <TransactionsProvider>
                        <GoalsProvider>
                          <ScreenTourProvider>
                            <Stack>
                              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                            </Stack>
                            <StatusBar style="auto" />
                            <ScreenTourOverlay />
                            <WelcomeGate />
                          </ScreenTourProvider>
                        </GoalsProvider>
                      </TransactionsProvider>
                    </CategoriesProvider>
                  </OnboardingProvider>
                </StorageProvider>
              </BudgetPreferencesProvider>
            </PasscodeGate>
          </PasscodeProvider>
        </AppThemeProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

/** Blocks the app until the shared passcode has been entered on this device. */
function PasscodeGate({ children }: { children: ReactNode }) {
  const { status } = usePasscode();
  if (status === 'loading') return null;
  if (status === 'needed') return <PasscodeScreen />;
  return <>{children}</>;
}

function WelcomeGate() {
  const { ready, hasSeenWelcome } = useOnboarding();
  return (
    <Modal
      visible={ready && !hasSeenWelcome}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={() => {}}>
      <WelcomeScreen />
    </Modal>
  );
}
