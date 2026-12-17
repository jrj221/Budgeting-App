import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IoChevronBack, IoChevronForward } from 'react-icons/io5';
import { useAppTheme } from '../../contexts/theme-context';

const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function buildMonthGrid(year: number, month: number): (Date | null)[] {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  return cells;
}

export function DatePicker({
  value,
  onChange,
  style,
  placeholder,
}: {
  value: Date | null;
  onChange: (date: Date) => void;
  style?: React.CSSProperties;
  placeholder?: string;
}) {
  const { scheme } = useAppTheme();
  const [open, setOpen] = useState(false);
  const viewBasis = value ?? new Date();
  const [viewYear, setViewYear] = useState(viewBasis.getFullYear());
  const [viewMonth, setViewMonth] = useState(viewBasis.getMonth());
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const POPOVER_WIDTH = 272;
  const GAP = 12;

  useEffect(() => {
    if (!open) return;
    const basis = value ?? new Date();
    setViewYear(basis.getFullYear());
    setViewMonth(basis.getMonth());

    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    // Anchor to the button itself, just below it — anchoring to some enclosing card instead
    // (a previous approach) could place the popover far from the button whenever the card
    // was large (e.g. the Add Transaction card, which spans Amount + Date), which read as
    // the calendar spawning in a "completely wrong" spot.
    const POPOVER_HEIGHT = 360;
    const fitsBelow = rect.bottom + GAP + POPOVER_HEIGHT <= window.innerHeight - 16;
    const rawTop = fitsBelow ? rect.bottom + GAP : rect.top - GAP - POPOVER_HEIGHT;
    const rawLeft = rect.left;

    // Clamp into the viewport regardless of anchor context, so this can never render off-screen.
    const left = Math.min(Math.max(16, rawLeft), window.innerWidth - POPOVER_WIDTH - 16);
    const top = Math.min(Math.max(16, rawTop), window.innerHeight - POPOVER_HEIGHT - 16);
    setPopoverPos({ top, left });
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideButton = rootRef.current?.contains(target);
      const insidePopover = popoverRef.current?.contains(target);
      if (!insideButton && !insidePopover) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const today = startOfDay(new Date());
  const cells = buildMonthGrid(viewYear, viewMonth);
  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const goMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  return (
    <div ref={rootRef} style={{ position: 'relative', display: style?.width ? 'block' : 'inline-block', ...style }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="app-pressable"
        style={{
          fontSize: 14,
          padding: '10px 12px',
          borderRadius: 'var(--radius-md)',
          border: `1px solid ${scheme.border}`,
          backgroundColor: scheme.surface,
          color: value ? scheme.text : scheme.textMuted,
          cursor: 'pointer',
          textAlign: 'left',
          minWidth: 160,
          width: style?.width ? '100%' : undefined,
          boxSizing: 'border-box',
        }}
      >
        {value
          ? value.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
          : (placeholder ?? 'Select date')}
      </button>

      {open && popoverPos && createPortal(
        <div
          ref={popoverRef}
          className="app-fade-in"
          style={{
            animationName: 'popIn',
            position: 'fixed',
            top: popoverPos.top,
            left: popoverPos.left,
            zIndex: 200,
            backgroundColor: scheme.background,
            border: `1px solid ${scheme.border}`,
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-lg)',
            padding: 14,
            width: 272,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 10,
            }}
          >
            <button type="button" onClick={() => goMonth(-1)} className="app-pressable" style={iconBtnStyle(scheme)} aria-label="Previous month">
              <IoChevronBack size={15} />
            </button>
            <span style={{ fontSize: 14, fontWeight: 700, color: scheme.text }}>{monthLabel}</span>
            <button type="button" onClick={() => goMonth(1)} className="app-pressable" style={iconBtnStyle(scheme)} aria-label="Next month">
              <IoChevronForward size={15} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, marginBottom: 4 }}>
            {WEEKDAY_LABELS.map((w, i) => (
              <div key={i} style={{ textAlign: 'center', fontSize: 11, color: scheme.textMuted, fontWeight: 600, padding: '4px 0' }}>
                {w}
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2 }}>
            {cells.map((date, i) => {
              if (!date) return <div key={i} />;
              const isToday = sameDay(date, today);
              const isSelected = value ? sameDay(date, value) : false;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    const d = new Date(date);
                    d.setHours(12, 0, 0, 0);
                    onChange(d);
                    setOpen(false);
                  }}
                  className="app-pressable"
                  style={{
                    aspectRatio: '1',
                    borderRadius: 'var(--radius-sm)',
                    border: isToday && !isSelected ? `1px solid ${scheme.border}` : 'none',
                    backgroundColor: isSelected ? scheme.lineChart : 'transparent',
                    color: isSelected ? '#fff' : scheme.text,
                    fontSize: 13,
                    fontWeight: isSelected ? 700 : 500,
                    cursor: 'pointer',
                  }}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              const d = new Date();
              d.setHours(12, 0, 0, 0);
              onChange(d);
              setOpen(false);
            }}
            className="app-pressable"
            style={{
              width: '100%',
              marginTop: 10,
              padding: '8px 0',
              borderRadius: 'var(--radius-sm)',
              border: `1px solid ${scheme.border}`,
              backgroundColor: 'transparent',
              color: scheme.text,
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Today
          </button>
        </div>,
        document.body,
      )}
    </div>
  );
}

function iconBtnStyle(scheme: { border: string; text: string }): React.CSSProperties {
  return {
    width: 26,
    height: 26,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'var(--radius-sm)',
    border: `1px solid ${scheme.border}`,
    backgroundColor: 'transparent',
    color: scheme.text,
    cursor: 'pointer',
  };
}
