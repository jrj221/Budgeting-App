import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchSetting, isSyncConfigured, putSetting } from '@/lib/supabase';

const STORAGE_KEY = 'budget:balance-offset-cents';
const PENDING_KEY = 'budget:balance-offset-pending';
const SETTING_ID = 'balance_offset';
const POLL_MS = 20000;

/**
 * A manual correction layered on top of the computed balance ("I actually have $X right now").
 * It only shifts the displayed balance and the projected-balance chart's starting point — it is
 * not a transaction, so history, budgets, goals and the spending pie are unaffected.
 *
 * Shared across devices through the `settings` table: a local change is pushed (and retried until
 * it lands), otherwise the server's value is pulled in on a timer. The local copy keeps it working offline.
 */
export function useBalanceOffset() {
  const [offsetCents, setOffsetState] = useState(0);
  const offsetRef = useRef(0);
  const pendingRef = useRef(false);

  const apply = useCallback((next: number) => {
    offsetRef.current = next;
    setOffsetState(next);
    AsyncStorage.setItem(STORAGE_KEY, String(next)).catch(() => {});
  }, []);

  const sync = useCallback(async () => {
    if (!isSyncConfigured) return;
    try {
      if (pendingRef.current) {
        const sent = offsetRef.current;
        await putSetting(SETTING_ID, String(sent));
        if (offsetRef.current === sent) {
          pendingRef.current = false;
          AsyncStorage.removeItem(PENDING_KEY).catch(() => {});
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
    let cancelled = false;
    AsyncStorage.multiGet([STORAGE_KEY, PENDING_KEY]).then(([[, v], [, p]]) => {
      if (cancelled) return;
      const n = v == null ? 0 : parseInt(v, 10);
      if (Number.isFinite(n)) {
        offsetRef.current = n;
        setOffsetState(n);
      }
      pendingRef.current = p === '1';
      sync();
    });
    const timer = setInterval(sync, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [sync]);

  const setOffsetCents = useCallback(
    (next: number) => {
      apply(next);
      pendingRef.current = true;
      AsyncStorage.setItem(PENDING_KEY, '1').catch(() => {});
      sync();
    },
    [apply, sync],
  );

  return [offsetCents, setOffsetCents] as const;
}
