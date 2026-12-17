import type { ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/app-shell';
import { DialogProvider } from './components/ui/confirm-dialog';
import { PasscodeScreen } from './components/passcode-screen';
import { WelcomeScreen } from './components/welcome-screen';
import { BudgetPreferencesProvider } from './contexts/budget-preferences-context';
import { CategoriesProvider } from './contexts/categories-context';
import { GoalsProvider } from './contexts/goals-context';
import { OnboardingProvider, useOnboarding } from './contexts/onboarding-context';
import { PasscodeProvider, usePasscode } from './contexts/passcode-context';
import { AppThemeProvider } from './contexts/theme-context';
import { TransactionsProvider } from './contexts/transactions-context';
import { StorageProvider } from './storage/storage-provider';
import { AddTransactionScreen } from './components/add-transaction/add-transaction-screen';
import { GoalsScreen } from './components/goals/goals-screen';
import { HistoryScreen } from './components/history/history-screen';
import { OverviewScreen } from './components/overview/overview-screen';
import { SettingsScreen } from './components/settings/settings-screen';

export default function App() {
  return (
    <AppThemeProvider>
      <PasscodeProvider>
        <PasscodeGate>
          <BudgetPreferencesProvider>
            <StorageProvider>
              <OnboardingProvider>
                <CategoriesProvider>
                  <TransactionsProvider>
                    <GoalsProvider>
                      <Gate />
                    </GoalsProvider>
                  </TransactionsProvider>
                </CategoriesProvider>
              </OnboardingProvider>
            </StorageProvider>
          </BudgetPreferencesProvider>
        </PasscodeGate>
      </PasscodeProvider>
    </AppThemeProvider>
  );
}

/** Blocks the app until the shared passcode has been entered in this browser. */
function PasscodeGate({ children }: { children: ReactNode }) {
  const { status } = usePasscode();
  if (status === 'needed') return <PasscodeScreen />;
  return <>{children}</>;
}

function Gate() {
  const { hasSeenWelcome } = useOnboarding();

  if (!hasSeenWelcome) {
    return (
      <DialogProvider>
        <WelcomeScreen />
      </DialogProvider>
    );
  }

  return (
    <DialogProvider>
      <AppShell>
        <Routes>
          <Route path="/" element={<OverviewScreen />} />
          <Route path="/goals" element={<GoalsScreen />} />
          <Route path="/add" element={<AddTransactionScreen />} />
          <Route path="/history" element={<HistoryScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
        </Routes>
      </AppShell>
    </DialogProvider>
  );
}
