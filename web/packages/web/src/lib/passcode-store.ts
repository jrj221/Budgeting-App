const KEY = 'budget-web:passcode';

// The passcode lives in this browser's localStorage so the app opens offline. It is entered once
// per browser and re-validated by the server on every sync.
export function getStoredPasscode(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setStoredPasscode(passcode: string): void {
  try {
    window.localStorage.setItem(KEY, passcode);
  } catch {
    // best-effort
  }
}

export function clearStoredPasscode(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // best-effort
  }
}
