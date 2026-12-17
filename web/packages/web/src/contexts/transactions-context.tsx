import { expandRepeatDates, type RepeatConfig, type Transaction } from '@budget/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useActiveDataAdapter } from '../storage/storage-provider';

type TransactionPatch = Partial<Pick<Transaction, 'mode' | 'amountCents' | 'title' | 'date' | 'categoryId'>>;

type TransactionsContextValue = {
  transactions: Transaction[];
  hydrated: boolean;
  addTransactions: (txs: Transaction[]) => void;
  updateTransaction: (id: string, patch: TransactionPatch) => void;
  updateTransactionAndFuture: (id: string, patch: TransactionPatch) => void;
  updateEntireSeries: (id: string, patch: TransactionPatch) => void;
  deleteTransaction: (id: string) => void;
  deleteTransactionAndFuture: (id: string) => void;
  deleteEntireSeries: (id: string) => void;
  editSeriesRepeat: (id: string, repeat: RepeatConfig) => void;
  replaceAll: (txs: Transaction[]) => void;
  clearAll: () => void;
};

const TransactionsContext = createContext<TransactionsContextValue | null>(null);

export function TransactionsProvider({ children }: { children: ReactNode }) {
  const adapter = useActiveDataAdapter();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // Re-hydrate whenever the active adapter changes (sign-in state or active budget switch).
  useEffect(() => {
    let cancelled = false;
    setHydrated(false);
    adapter
      .hydrate()
      .then(({ transactions: txs }) => {
        if (cancelled) return;
        setTransactions(txs);
        setHydrated(true);
      })
      .catch(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, [adapter]);

  // Poll-driven updates from a remote adapter, when available.
  useEffect(() => {
    if (!adapter.onRemoteChange) return;
    return adapter.onRemoteChange((snapshot) => {
      setTransactions(snapshot.transactions);
    });
  }, [adapter]);

  const addTransactions = useCallback(
    (txs: Transaction[]) => {
      if (txs.length === 0) return;
      setTransactions((existing) => [...existing, ...txs]);
      adapter.addTransactions(txs).catch(() => {});
    },
    [adapter],
  );

  const updateTransaction = useCallback(
    (id: string, patch: TransactionPatch) => {
      setTransactions((existing) => existing.map((t) => (t.id === id ? { ...t, ...patch } : t)));
      adapter.updateTransaction(id, patch).catch(() => {});
    },
    [adapter],
  );

  const updateTransactionAndFuture = useCallback(
    (id: string, patch: TransactionPatch) => {
      setTransactions((existing) => {
        const target = existing.find((t) => t.id === id);
        if (!target) return existing;
        const seriesId = target.seriesId;
        const fromTime = new Date(target.date).getTime();
        const affectedIds: string[] = [];
        const next = existing.map((t) => {
          if (t.id === id) {
            affectedIds.push(t.id);
            return { ...t, ...patch };
          }
          if (seriesId && t.seriesId === seriesId && new Date(t.date).getTime() >= fromTime) {
            // For future siblings, never overwrite their date — only the editable fields.
            const { date: _, ...rest } = patch;
            void _;
            affectedIds.push(t.id);
            return { ...t, ...rest };
          }
          return t;
        });
        for (const affectedId of affectedIds) {
          const isTarget = affectedId === id;
          adapter.updateTransaction(affectedId, isTarget ? patch : stripDate(patch)).catch(() => {});
        }
        return next;
      });
    },
    [adapter],
  );

  const updateEntireSeries = useCallback(
    (id: string, patch: TransactionPatch) => {
      setTransactions((existing) => {
        const target = existing.find((t) => t.id === id);
        if (!target) return existing;
        const seriesId = target.seriesId;
        const next = existing.map((t) => {
          if (t.id === id) {
            adapter.updateTransaction(t.id, patch).catch(() => {});
            return { ...t, ...patch };
          }
          if (seriesId && t.seriesId === seriesId) {
            // Siblings keep their own dates — only the editable fields change.
            adapter.updateTransaction(t.id, stripDate(patch)).catch(() => {});
            return { ...t, ...stripDate(patch) };
          }
          return t;
        });
        return next;
      });
    },
    [adapter],
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setTransactions((existing) => existing.filter((t) => t.id !== id));
      adapter.deleteTransaction(id).catch(() => {});
    },
    [adapter],
  );

  const deleteTransactionAndFuture = useCallback(
    (id: string) => {
      setTransactions((existing) => {
        const target = existing.find((t) => t.id === id);
        if (!target) return existing;
        const fromTime = new Date(target.date).getTime();
        const seriesId = target.seriesId;
        const toDelete: string[] = [];
        const next = existing.filter((t) => {
          if (t.id === id) {
            toDelete.push(t.id);
            return false;
          }
          if (seriesId && t.seriesId === seriesId && new Date(t.date).getTime() >= fromTime) {
            toDelete.push(t.id);
            return false;
          }
          return true;
        });
        for (const deletedId of toDelete) {
          adapter.deleteTransaction(deletedId).catch(() => {});
        }
        return next;
      });
    },
    [adapter],
  );

  const deleteEntireSeries = useCallback(
    (id: string) => {
      setTransactions((existing) => {
        const target = existing.find((t) => t.id === id);
        if (!target || !target.seriesId) {
          // Not part of a series (shouldn't normally be called this way) — fall back to
          // deleting just the one transaction rather than silently no-op'ing.
          adapter.deleteTransaction(id).catch(() => {});
          return existing.filter((t) => t.id !== id);
        }
        const seriesId = target.seriesId;
        const toDelete: string[] = [];
        const next = existing.filter((t) => {
          if (t.seriesId === seriesId) {
            toDelete.push(t.id);
            return false;
          }
          return true;
        });
        for (const deletedId of toDelete) {
          adapter.deleteTransaction(deletedId).catch(() => {});
        }
        return next;
      });
    },
    [adapter],
  );

  // Changes how a series repeats going forward: this occurrence keeps its own date/amount/
  // title/category, every future occurrence in the series is dropped, and a fresh run is
  // generated from the new RepeatConfig starting at this transaction's date. Occurrences are
  // materialized upfront rather than computed by a live recurrence engine, so "editing the
  // pattern" has to mean regenerating the tail rather than mutating a stored rule.
  const editSeriesRepeat = useCallback(
    (id: string, repeat: RepeatConfig) => {
      setTransactions((existing) => {
        const target = existing.find((t) => t.id === id);
        if (!target) return existing;
        const fromTime = new Date(target.date).getTime();
        const seriesId = target.seriesId;
        const toDelete: string[] = [];
        const kept = existing.filter((t) => {
          if (t.id === id) return true;
          if (seriesId && t.seriesId === seriesId && new Date(t.date).getTime() >= fromTime) {
            toDelete.push(t.id);
            return false;
          }
          return true;
        });
        for (const deletedId of toDelete) {
          adapter.deleteTransaction(deletedId).catch(() => {});
        }

        const futureDates = expandRepeatDates(new Date(target.date), repeat).slice(1);
        const newSeriesId = repeat.enabled && futureDates.length > 0 ? (seriesId ?? `series-${Date.now().toString(36)}`) : null;
        const updatedTarget: Transaction = { ...target, seriesId: newSeriesId };
        const added: Transaction[] = futureDates.map((date, i) => ({
          ...target,
          id: `tx-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 8)}`,
          seriesId: newSeriesId,
          date: date.toISOString(),
        }));

        if (newSeriesId !== seriesId) {
          adapter.updateTransaction(id, { seriesId: newSeriesId }).catch(() => {});
        }
        if (added.length > 0) adapter.addTransactions(added).catch(() => {});

        return kept.map((t) => (t.id === id ? updatedTarget : t)).concat(added);
      });
    },
    [adapter],
  );

  // replaceAll/clearAll are bulk local-state operations; the adapter is reconciled by
  // reconcileAdapter (diffing old vs new) since there's no bulk-replace API surface.
  const transactionsRef = useRef(transactions);
  transactionsRef.current = transactions;

  const replaceAll = useCallback(
    (txs: Transaction[]) => {
      const prev = transactionsRef.current;
      setTransactions(txs);
      reconcileTransactions(adapter, prev, txs);
    },
    [adapter],
  );

  const clearAll = useCallback(() => {
    const prev = transactionsRef.current;
    setTransactions([]);
    for (const tx of prev) adapter.deleteTransaction(tx.id).catch(() => {});
  }, [adapter]);

  const value = useMemo(
    () => ({
      transactions,
      hydrated,
      addTransactions,
      updateTransaction,
      updateTransactionAndFuture,
      updateEntireSeries,
      deleteTransaction,
      deleteTransactionAndFuture,
      deleteEntireSeries,
      editSeriesRepeat,
      replaceAll,
      clearAll,
    }),
    [
      transactions,
      hydrated,
      addTransactions,
      updateTransaction,
      updateTransactionAndFuture,
      updateEntireSeries,
      deleteTransaction,
      deleteTransactionAndFuture,
      deleteEntireSeries,
      editSeriesRepeat,
      replaceAll,
      clearAll,
    ],
  );

  return <TransactionsContext.Provider value={value}>{children}</TransactionsContext.Provider>;
}

function stripDate(patch: TransactionPatch): TransactionPatch {
  const { date: _date, ...rest } = patch;
  void _date;
  return rest;
}

function reconcileTransactions(
  adapter: ReturnType<typeof useActiveDataAdapter>,
  prev: Transaction[],
  next: Transaction[],
) {
  const prevIds = new Set(prev.map((t) => t.id));
  const nextIds = new Set(next.map((t) => t.id));
  const added = next.filter((t) => !prevIds.has(t.id));
  const removed = prev.filter((t) => !nextIds.has(t.id));
  if (added.length > 0) adapter.addTransactions(added).catch(() => {});
  for (const tx of removed) adapter.deleteTransaction(tx.id).catch(() => {});
}

export function useTransactions() {
  const ctx = useContext(TransactionsContext);
  if (!ctx) throw new Error('useTransactions must be used inside TransactionsProvider');
  return ctx;
}
