import { Palette } from '@budget/shared';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAppTheme } from '../../contexts/theme-context';
import { Modal } from './modal';

type ConfirmOptions = {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** Extra choices rendered above the confirm/cancel pair, e.g. "Delete series" vs "Delete this one". */
  extraActions?: { label: string; value: string }[];
};

type InfoOptions = {
  title: string;
  message: ReactNode;
  okLabel?: string;
};

type PendingConfirm = ConfirmOptions & { resolve: (value: string | null) => void };
type PendingInfo = InfoOptions & { resolve: () => void };

type DialogContextValue = {
  confirm: (options: ConfirmOptions) => Promise<string | null>;
  info: (options: InfoOptions) => Promise<void>;
};

const DialogContext = createContext<DialogContextValue | null>(null);

/**
 * Replaces window.confirm/window.alert with themed modals. `confirm` resolves 'confirm',
 * an extraActions value, or null (cancelled) — callers branch on the resolved string instead
 * of chaining nested window.confirm calls.
 */
export function DialogProvider({ children }: { children: ReactNode }) {
  const { scheme } = useAppTheme();
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [pendingInfo, setPendingInfo] = useState<PendingInfo | null>(null);
  const confirmRef = useRef<PendingConfirm | null>(null);
  const infoRef = useRef<PendingInfo | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<string | null>((resolve) => {
      const pending = { ...options, resolve };
      confirmRef.current = pending;
      setPendingConfirm(pending);
    });
  }, []);

  const info = useCallback((options: InfoOptions) => {
    return new Promise<void>((resolve) => {
      const pending = { ...options, resolve };
      infoRef.current = pending;
      setPendingInfo(pending);
    });
  }, []);

  const closeConfirm = (value: string | null) => {
    confirmRef.current?.resolve(value);
    confirmRef.current = null;
    setPendingConfirm(null);
  };

  const closeInfo = () => {
    infoRef.current?.resolve();
    infoRef.current = null;
    setPendingInfo(null);
  };

  const value = useMemo(() => ({ confirm, info }), [confirm, info]);

  return (
    <DialogContext.Provider value={value}>
      {children}

      <Modal visible={!!pendingConfirm} onClose={() => closeConfirm(null)} maxWidth={420} title={pendingConfirm?.title}>
        {pendingConfirm && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ fontSize: 14, color: scheme.textMuted, lineHeight: 1.5 }}>{pendingConfirm.message}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {pendingConfirm.extraActions?.map((action) => (
                <button
                  key={action.value}
                  onClick={() => closeConfirm(action.value)}
                  className="app-pressable"
                  style={{
                    padding: '11px 0',
                    borderRadius: 'var(--radius-md)',
                    border: `1px solid ${pendingConfirm.destructive ? Palette.spent : scheme.border}`,
                    backgroundColor: 'transparent',
                    color: pendingConfirm.destructive ? Palette.spent : scheme.text,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {action.label}
                </button>
              ))}
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={() => closeConfirm(null)}
                  className="app-pressable"
                  style={{
                    flex: 1,
                    padding: '11px 0',
                    borderRadius: 'var(--radius-md)',
                    border: `1px solid ${scheme.border}`,
                    backgroundColor: 'transparent',
                    color: scheme.textMuted,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {pendingConfirm.cancelLabel ?? 'Cancel'}
                </button>
                {!pendingConfirm.extraActions?.length && (
                  <button
                    onClick={() => closeConfirm('confirm')}
                    className="app-pressable"
                    style={{
                      flex: 1,
                      padding: '11px 0',
                      borderRadius: 'var(--radius-md)',
                      border: 'none',
                      backgroundColor: pendingConfirm.destructive ? Palette.spent : Palette.brand,
                      color: '#fff',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {pendingConfirm.confirmLabel ?? 'Confirm'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal visible={!!pendingInfo} onClose={closeInfo} maxWidth={420} title={pendingInfo?.title}>
        {pendingInfo && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ fontSize: 14, color: scheme.textMuted, lineHeight: 1.5 }}>{pendingInfo.message}</div>
            <button
              onClick={closeInfo}
              className="app-pressable"
              style={{ padding: '11px 0', borderRadius: 'var(--radius-md)', border: 'none', backgroundColor: Palette.brand, color: '#fff', fontWeight: 600, cursor: 'pointer' }}
            >
              {pendingInfo.okLabel ?? 'OK'}
            </button>
          </div>
        )}
      </Modal>
    </DialogContext.Provider>
  );
}

export function useDialog() {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error('useDialog must be used inside DialogProvider');
  return ctx;
}
