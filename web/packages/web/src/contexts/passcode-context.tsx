import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { clearStoredPasscode, getStoredPasscode, setStoredPasscode } from '../lib/passcode-store';
import { checkPasscode, isSyncConfigured, setPasscode } from '../lib/supabase';

type Status = 'needed' | 'ready';

type PasscodeContextValue = {
  status: Status;
  /** Validates against the server and stores it on success. Resolves to an error message, or null on success. */
  submit: (passcode: string) => Promise<string | null>;
  /** Forget the passcode in this browser (returns to the passcode screen). */
  lock: () => void;
};

const PasscodeContext = createContext<PasscodeContextValue | null>(null);

function initialStatus(): Status {
  // Without a configured Supabase project the app is purely local — nothing to unlock.
  if (!isSyncConfigured) return 'ready';
  // A stored passcode is trusted as-is so the app opens offline; the server re-checks it on every sync.
  const stored = getStoredPasscode();
  if (stored) {
    setPasscode(stored);
    return 'ready';
  }
  return 'needed';
}

export function PasscodeProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>(initialStatus);

  const submit = useCallback(async (passcode: string) => {
    const trimmed = passcode.trim();
    if (!trimmed) return 'Enter the passcode.';
    try {
      if (!(await checkPasscode(trimmed))) return 'Wrong passcode.';
    } catch {
      return "Couldn't reach the server. Check your connection and try again.";
    }
    setStoredPasscode(trimmed);
    setPasscode(trimmed);
    setStatus('ready');
    return null;
  }, []);

  const lock = useCallback(() => {
    clearStoredPasscode();
    setPasscode(null);
    setStatus('needed');
  }, []);

  const value = useMemo(() => ({ status, submit, lock }), [status, submit, lock]);
  return <PasscodeContext.Provider value={value}>{children}</PasscodeContext.Provider>;
}

export function usePasscode() {
  const ctx = useContext(PasscodeContext);
  if (!ctx) throw new Error('usePasscode must be used inside PasscodeProvider');
  return ctx;
}
