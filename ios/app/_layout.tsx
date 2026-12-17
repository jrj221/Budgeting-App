import { Stack } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ReactNode } from 'react';
import 'react-native-reanimated';

import { IntroOverlay } from '@/components/intro-overlay';
import { PasscodeScreen } from '@/components/passcode-screen';
import { BudgetPreferencesProvider } from '@/contexts/budget-preferences-context';
import { CategoriesProvider } from '@/contexts/categories-context';
import { CategoryPickProvider } from '@/contexts/category-pick-context';
import { GoalDraftProvider } from '@/contexts/goal-draft-context';
import { HistoryViewProvider } from '@/contexts/history-view-context';
import { GoalsProvider } from '@/contexts/goals-context';
import { OnboardingProvider, useOnboarding } from '@/contexts/onboarding-context';
import { PasscodeProvider, usePasscode } from '@/contexts/passcode-context';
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
                            <GoalDraftProvider>
                              <CategoryPickProvider>
                              <HistoryViewProvider>
                                <RootStack />
                              </HistoryViewProvider>
                            </CategoryPickProvider>
                            </GoalDraftProvider>
                            <StatusBar style="auto" />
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
      <IntroOverlay />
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

/**
 * The welcome flow is a real route (not a modal) so screens like Budget can be pushed from it.
 * Which routes exist depends on whether welcome has been completed: finishing it (or resetting
 * the budget from Settings) swaps the available set and the router redirects automatically.
 */
function RootStack() {
  const { ready, hasSeenWelcome } = useOnboarding();
  if (!ready) return null;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={hasSeenWelcome}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="goal-editor" />
        <Stack.Screen name="history-sort" />
        <Stack.Screen name="history-filter" />
        <Stack.Screen name="edit-transaction" />
        <Stack.Screen name="select-category" />
        <Stack.Screen name="edit-categories" />
      </Stack.Protected>
      <Stack.Protected guard={!hasSeenWelcome}>
        <Stack.Screen name="welcome" options={{ gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Screen name="budgets" />
      <Stack.Screen name="funds" />
      <Stack.Screen name="goal-icon" />
    </Stack>
  );
}
