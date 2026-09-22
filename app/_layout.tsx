import { Stack } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { Modal } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';

import { ScreenTourOverlay } from '@/components/screen-tour-overlay';
import { TourOverlay } from '@/components/tour-overlay';
import { WelcomeScreen } from '@/components/welcome-screen';
import { AuthProvider } from '@/auth/AuthContext';
import { BudgetPreferencesProvider } from '@/contexts/budget-preferences-context';
import { BudgetSessionProvider } from '@/contexts/budget-session-context';
import { CategoriesProvider } from '@/contexts/categories-context';
import { GoalsProvider } from '@/contexts/goals-context';
import { OnboardingProvider, useOnboarding } from '@/contexts/onboarding-context';
import { ScreenTourProvider } from '@/contexts/screen-tour-context';
import { TourProvider } from '@/contexts/tour-context';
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
        <AuthProvider>
          <BudgetSessionProvider>
            <BudgetPreferencesProvider>
              <StorageProvider>
                <OnboardingProvider>
                  <CategoriesProvider>
                    <TransactionsProvider>
                      <GoalsProvider>
                        <TourProvider>
                          <ScreenTourProvider>
                            <Stack>
                              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                              <Stack.Screen name="grid-menu" options={{ presentation: 'modal', title: 'Menu' }} />
                            </Stack>
                            <StatusBar style="auto" />
                            <TourOverlay />
                            <ScreenTourOverlay />
                            <WelcomeGate />
                          </ScreenTourProvider>
                        </TourProvider>
                      </GoalsProvider>
                    </TransactionsProvider>
                  </CategoriesProvider>
                </OnboardingProvider>
              </StorageProvider>
            </BudgetPreferencesProvider>
          </BudgetSessionProvider>
        </AuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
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
