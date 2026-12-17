import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSetting, isSyncConfigured, putSetting } from '../lib/supabase';
import { STORAGE_KEYS } from '../storage/keys';

const PENDING_KEY = 'budget-web:balance-offset-pending';
const SETTING_ID = 'balance_offset';
const POLL_MS = 20000;

function readInitial(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.BALANCE_OFFSET);
    const n = raw == null ? 0 : parseInt(raw, 10);
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

function store(key: string, value: string | null) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // best-effort
  }
}

/**
 * A manual correction layered on top of the computed balance ("I actually have $X right now").
 * It only shifts the displayed balance and the projected-balance chart's starting point — it is
 * not a transaction, so history, budgets, goals and the spending pie are unaffected.
 *
 * Shared across devices through the `settings` table: a local change is pushed (and retried until
 * it lands), otherwise the server's value is pulled in on a timer. The local copy keeps it working offline.
 */
export function useBalanceOffset(): [number, (next: number) => void] {
  const [offsetCents, setOffsetState] = useState(readInitial);
  const offsetRef = useRef(offsetCents);
  const pendingRef = useRef(window.localStorage.getItem(PENDING_KEY) === '1');

  const apply = useCallback((next: number) => {
    offsetRef.current = next;
    setOffsetState(next);
    store(STORAGE_KEYS.BALANCE_OFFSET, String(next));
  }, []);

  const sync = useCallback(async () => {
    if (!isSyncConfigured) return;
    try {
      if (pendingRef.current) {
        const sent = offsetRef.current;
        await putSetting(SETTING_ID, String(sent));
        if (offsetRef.current === sent) {
          pendingRef.current = false;
          store(PENDING_KEY, null);
        }
        return;
      }
      const remote = await fetchSetting(SETTING_ID);
      if (pendingRef.current) return; // changed locally while fetching — the next pass pushes it
      if (remote == null) {
        if (offsetRef.current !== 0) await putSetting(SETTING_ID, String(offsetRef.current));
        return;
      }
      const n = parseInt(remote, 10);
      if (Number.isFinite(n) && n !== offsetRef.current) apply(n);
    } catch (err) {
      console.warn('Balance sync failed (will retry):', err);
    }
  }, [apply]);

  useEffect(() => {
    sync();
    const timer = setInterval(sync, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [sync]);

  const setOffsetCents = useCallback(
    (next: number) => {
      apply(next);
      pendingRef.current = true;
      store(PENDING_KEY, '1');
      sync();
    },
    [apply, sync],
  );

  return [offsetCents, setOffsetCents];
}
