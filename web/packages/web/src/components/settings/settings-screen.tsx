import { DEFAULT_CATEGORIES, Palette } from '@budget/shared';
import { DEV_TOOLS_VISIBLE } from '../../dev';
import { useAppTheme } from '../../contexts/theme-context';
import { useCategories } from '../../contexts/categories-context';
import { useGoals } from '../../contexts/goals-context';
import { useOnboarding } from '../../contexts/onboarding-context';
import { usePreferences } from '../../contexts/preferences-context';
import { useTransactions } from '../../contexts/transactions-context';
import { Card } from '../ui/card';
import { TogglePill } from '../ui/toggle-pill';
import { useDialog } from '../ui/confirm-dialog';
import { DevToolsCard } from './dev-tools-card';

export function SettingsScreen() {
  const { scheme: current, schemes, setSchemeId } = useAppTheme();
  const { preferences, setRequireNamedTransactions } = usePreferences();
  const { clearAll } = useTransactions();
  const { clearAll: clearAllGoals } = useGoals();
  const { replaceAll: replaceAllCategories } = useCategories();
  const { resetWelcome } = useOnboarding();
  const { confirm } = useDialog();

  const onResetBudget = async () => {
    const choice = await confirm({
      title: 'Reset budget?',
      message: 'This clears every transaction and brings you back to the welcome screen so you can pick a new starting balance.',
      confirmLabel: 'Reset',
      destructive: true,
    });
    if (choice === 'confirm') {
      clearAllGoals();
      clearAll();
      // Categories go back to the defaults too, so custom categories and budget amounts are cleared.
      replaceAllCategories(DEFAULT_CATEGORIES);
      resetWelcome();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h1 style={{ fontSize: 30, fontWeight: 700, margin: 0 }}>Settings</h1>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 760 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Card padding="lg" className="app-slide-up">
            <div style={{ fontWeight: 700, color: current.text, marginBottom: 14, fontSize: 15 }}>Color scheme</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 }}>
              {schemes.map((scheme) => {
                const active = current.id === scheme.id;
                return (
                  <button
                    key={scheme.id}
                    onClick={() => setSchemeId(scheme.id)}
                    className="app-pressable"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '12px 14px',
                      border: `1px solid ${active ? current.lineChart : current.border}`,
                      borderRadius: 'var(--radius-md)',
                      background: active ? current.surface : 'none',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                    onMouseEnter={(e) => {
                      if (!active) e.currentTarget.style.backgroundColor = current.surface;
                    }}
                    onMouseLeave={(e) => {
                      if (!active) e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
                        <span style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: scheme.background, border: `1px solid ${scheme.border}`, display: 'inline-block' }} />
                        <span style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: scheme.text, display: 'inline-block' }} />
                        <span style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: scheme.lineChart, display: 'inline-block' }} />
                      </div>
                      <span style={{ color: current.text, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{scheme.name}</span>
                    </div>
                    {active && <span style={{ color: scheme.lineChart, fontWeight: 700, flexShrink: 0, fontSize: 13 }}>✓</span>}
                  </button>
                );
              })}
            </div>
          </Card>

          {DEV_TOOLS_VISIBLE && <DevToolsCard />}

          <Card padding="lg" className="app-slide-up">
            <div style={{ fontWeight: 700, color: current.text, marginBottom: 12, fontSize: 15 }}>Preferences</div>
            <div
              onClick={() => setRequireNamedTransactions(!preferences.requireNamedTransactions)}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', gap: 16 }}
            >
              <div>
                <div style={{ color: current.text, fontSize: 14 }}>Require named transactions</div>
                <div style={{ color: current.textMuted, fontSize: 12, marginTop: 2 }}>Warn when submitting a transaction without a name</div>
              </div>
              <TogglePill value={preferences.requireNamedTransactions} onValueChange={setRequireNamedTransactions} ariaLabel="Require named transactions" />
            </div>
          </Card>

          <Card padding="lg" className="app-slide-up">
            <div style={{ fontWeight: 700, color: current.text, marginBottom: 6, fontSize: 15 }}>Start fresh</div>
            <p style={{ color: current.textMuted, fontSize: 13, margin: '0 0 14px' }}>
              Reset everything and pick a new starting balance from the welcome screen.
            </p>
            <button
              onClick={onResetBudget}
              className="app-pressable"
              style={{ background: 'none', border: 'none', color: Palette.spent, cursor: 'pointer', fontSize: 14, padding: 0 }}
            >
              Reset budget
            </button>
          </Card>
        </div>
      </div>
    </div>
  );
}
