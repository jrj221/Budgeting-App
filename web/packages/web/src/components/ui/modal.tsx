import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useAppTheme } from '../../contexts/theme-context';
import { SIDEBAR_WIDTH } from '../sidebar-nav';

/** Left inset of the modal overlay: the sidebar's width inside the app shell, 0 on full-page screens (welcome). */
const ModalInsetContext = createContext<number>(SIDEBAR_WIDTH);
export const ModalInsetProvider = ModalInsetContext.Provider;

export function Modal({
  visible,
  onClose,
  children,
  maxWidth = 480,
  title,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: number;
  title?: ReactNode;
}) {
  const { scheme } = useAppTheme();
  const leftInset = useContext(ModalInsetContext);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, onClose]);

  if (!visible) return null;

  // Rendered via a portal to document.body rather than in place: a modal opened from
  // inside another modal would otherwise nest inside that outer modal's .app-slide-up
  // content box, which runs a `transform` animation — and any transformed ancestor
  // becomes the containing block for this modal's `position: fixed` overlay, so it'd
  // render confined to (and barely visible within) the outer modal instead of the
  // full viewport.
  return createPortal(
    <div
      onClick={onClose}
      className="app-fade-in"
      style={{
        position: 'fixed',
        top: 0,
        bottom: 0,
        left: leftInset,
        right: 0,
        backgroundColor: 'rgba(15, 18, 22, 0.45)',
        backdropFilter: 'blur(2px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        padding: 24,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="app-slide-up"
        style={{
          backgroundColor: scheme.background,
          border: `1px solid ${scheme.border}`,
          borderRadius: 'var(--radius-xl)',
          width: '100%',
          maxWidth,
          maxHeight: '85vh',
          overflowY: 'auto',
          padding: 24,
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {title != null && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
            <span style={{ fontWeight: 700, fontSize: 18, color: scheme.text }}>{title}</span>
            <button
              onClick={onClose}
              className="app-pressable"
              style={{
                background: 'none',
                border: 'none',
                color: scheme.textMuted,
                fontSize: 18,
                cursor: 'pointer',
                padding: 4,
                lineHeight: 1,
                borderRadius: 'var(--radius-sm)',
              }}
              aria-label="Close"
            >
              ✕
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body
  );
}
