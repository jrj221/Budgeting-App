import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { clearStoredPasscode, getStoredPasscode, setStoredPasscode } from '@/lib/passcode-store';
import { checkPasscode, isSyncConfigured, setPasscode } from '@/lib/supabase';

type Status = 'loading' | 'needed' | 'ready';

type PasscodeContextValue = {
  status: Status;
  /** Validates against the server and stores it on success. Resolves to an error message, or null on success. */
  submit: (passcode: string) => Promise<string | null>;
  /** Forget the passcode on this device (returns to the passcode screen). */
  lock: () => Promise<void>;
};

const PasscodeContext = createContext<PasscodeContextValue | null>(null);

export function PasscodeProvider({ children }: { children: ReactNode }) {
  // Without a configured Supabase project the app is purely on-device — nothing to unlock.
  const [status, setStatus] = useState<Status>(isSyncConfigured ? 'loading' : 'ready');

  useEffect(() => {
    if (!isSyncConfigured) return;
    getStoredPasscode().then((stored) => {
      // A stored passcode is trusted as-is so the app opens offline; the server re-checks it on every sync.
      if (stored) setPasscode(stored);
      setStatus(stored ? 'ready' : 'needed');
    });
  }, []);

  const submit = useCallback(async (passcode: string) => {
    const trimmed = passcode.trim();
    if (!trimmed) return 'Enter the passcode.';
    try {
      if (!(await checkPasscode(trimmed))) return 'Wrong passcode.';
    } catch {
      return "Couldn't reach the server. Check your connection and try again.";
    }
    await setStoredPasscode(trimmed);
    setPasscode(trimmed);
    setStatus('ready');
    return null;
  }, []);

  const lock = useCallback(async () => {
    await clearStoredPasscode();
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
