import { Palette } from '@budget/shared';
import { useState, type FormEvent } from 'react';
import { usePasscode } from '../contexts/passcode-context';
import { useAppTheme } from '../contexts/theme-context';
import { Spinner } from './ui/spinner';

/** Shown once per browser until the shared passcode is entered. */
export function PasscodeScreen() {
  const { scheme } = useAppTheme();
  const { submit } = usePasscode();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const message = await submit(value);
    if (message) {
      setError(message);
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        backgroundColor: scheme.background,
        color: scheme.text,
      }}
    >
      <form
        onSubmit={onSubmit}
        className="app-slide-up"
        style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>Enter passcode</h1>
        <p style={{ color: scheme.textMuted, fontSize: 15, margin: 0 }}>
          Enter the shared passcode to sync your budget. You only need to do this once in this browser.
        </p>
        <input
          type="password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Passcode"
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          style={{
            color: scheme.text,
            backgroundColor: scheme.cardBackground,
            border: `1px solid ${scheme.border}`,
            borderRadius: 12,
            padding: 14,
            fontSize: 16,
          }}
        />
        {error && <div style={{ color: Palette.spent, fontSize: 14 }}>{error}</div>}
        <button
          type="submit"
          disabled={busy}
          className="app-pressable"
          style={{
            backgroundColor: Palette.brand,
            color: '#fff',
            border: 'none',
            borderRadius: 12,
            padding: 14,
            fontSize: 16,
            fontWeight: 600,
            cursor: busy ? 'default' : 'pointer',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          {busy ? <Spinner size={18} color="#fff" /> : 'Unlock'}
        </button>
      </form>
    </div>
  );
}
