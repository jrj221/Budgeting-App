import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IoChevronDown } from 'react-icons/io5';
import { useAppTheme } from '../../contexts/theme-context';
import { CategoryIcon } from '../category-icon';

export type DropdownOption<T extends string> = { value: T; label: string };

/**
 * A themed replacement for a native <select>, matching the app's card/popover styling
 * instead of the browser's unstyled OS dropdown. Portals its menu to document.body (like
 * DatePicker) so it isn't clipped by an ancestor's overflow:hidden or a transformed modal.
 *
 * `renderOption`/`renderValue` let a caller show more than plain text per option (e.g. a
 * category's icon and color) without duplicating the portal/positioning logic elsewhere —
 * see CategoryDropdown for that use.
 */
export function Dropdown<T extends string>({
  value,
  options,
  onChange,
  minWidth = 160,
  maxMenuHeight = 320,
  style,
  renderOption,
  renderValue,
}: {
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  minWidth?: number;
  /** Caps the menu's visible height so a long list scrolls instead of growing indefinitely —
   * a shorter value (relative to the option row height) makes it visually obvious you're
   * mid-list rather than seeing everything at once. */
  maxMenuHeight?: number;
  style?: React.CSSProperties;
  renderOption?: (option: DropdownOption<T>, active: boolean) => ReactNode;
  renderValue?: (option: DropdownOption<T> | undefined) => ReactNode;
}) {
  const { scheme } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const GAP = 6;

  useEffect(() => {
    if (!open) return;
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    setMenuPos({
      top: rect.bottom + GAP,
      left: rect.left,
      width: Math.max(rect.width, minWidth),
    });
  }, [open, minWidth]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    // The menu is portaled to document.body with fixed coordinates computed once at open
    // time — it doesn't track the trigger button's position, so if the page (or any
    // scrollable ancestor) scrolls while open, the menu would stay put while the button
    // moves out from under it. Closing on scroll matches how a native <select> behaves and
    // avoids having to recompute position on every scroll frame. Scrolling *inside* the
    // menu's own option list must not trigger this — that scroll event still bubbles up
    // through the capture phase (its target is the menu itself), so it's explicitly excluded.
    const onScroll = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, { capture: true });
    };
  }, [open]);

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={rootRef} style={{ position: 'relative', display: 'inline-block', ...style }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="app-pressable"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '8px 12px',
          borderRadius: 'var(--radius-sm)',
          border: `1px solid ${scheme.border}`,
          // scheme.cardBackground is intentionally semi-transparent (rgba) in most color
          // schemes — fine for a Card sitting over the page background, but wrong here
          // since this is a solid floating control. scheme.surface is always opaque.
          backgroundColor: scheme.surface,
          color: scheme.text,
          fontSize: 12,
          fontWeight: 600,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
          boxShadow: open ? 'none' : 'var(--shadow-sm)',
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {renderValue ? renderValue(selected) : <span>{selected?.label ?? ''}</span>}
        <IoChevronDown size={12} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 150ms ease-out', color: scheme.textMuted, flexShrink: 0 }} />
      </button>

      {open &&
        menuPos &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            className="app-fade-in"
            style={{
              position: 'fixed',
              top: menuPos.top,
              left: menuPos.left,
              minWidth: menuPos.width,
              backgroundColor: scheme.surface,
              border: `1px solid ${scheme.border}`,
              borderRadius: 'var(--radius-md)',
              boxShadow: 'var(--shadow-lg)',
              padding: 6,
              zIndex: 200,
              maxHeight: maxMenuHeight,
              overflowY: 'auto',
            }}
          >
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className="app-pressable"
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-sm)',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: 13,
                    fontWeight: active ? 700 : 500,
                    backgroundColor: active ? scheme.background : 'transparent',
                    color: active ? scheme.text : scheme.textMuted,
                  }}
                >
                  {renderOption ? renderOption(opt, active) : opt.label}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}

type CategoryLike = { id: string; name: string; color: string; icon: string };

const NONE_CATEGORY_VALUE = '__none__';

/**
 * Category picker built on Dropdown, showing each category's icon and color instead of a
 * flat text list — replaces the long wrapping row of pills that got hard to scan once there
 * were more than a handful of categories.
 */
export function CategoryDropdown({
  categories,
  value,
  onChange,
  allowNone = true,
  style,
}: {
  categories: CategoryLike[];
  value: string | null;
  onChange: (id: string | null) => void;
  allowNone?: boolean;
  style?: React.CSSProperties;
}) {
  const { scheme } = useAppTheme();
  const byId = new Map(categories.map((c) => [c.id, c]));

  const options: DropdownOption<string>[] = [
    ...(allowNone ? [{ value: NONE_CATEGORY_VALUE, label: 'None' }] : []),
    ...categories.map((c) => ({ value: c.id, label: c.name })),
  ];

  const renderRow = (opt: DropdownOption<string>) => {
    const cat = byId.get(opt.value);
    return (
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        {cat ? (
          <CategoryIcon name={cat.icon} size={13} color={cat.color} />
        ) : (
          <span style={{ width: 13, height: 13, flexShrink: 0 }} />
        )}
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{opt.label}</span>
      </span>
    );
  };

  return (
    <Dropdown
      value={value ?? NONE_CATEGORY_VALUE}
      options={options}
      onChange={(id) => onChange(id === NONE_CATEGORY_VALUE ? null : id)}
      minWidth={200}
      // Shorter than the default 320px so a long category list visibly scrolls (about
      // 4-5 rows tall) instead of trying to fit everything, which made it easy to miss that
      // there was more to scroll to.
      maxMenuHeight={300}
      style={{ width: style?.width ?? undefined, ...style }}
      renderValue={(selected) =>
        selected ? renderRow(selected) : <span style={{ color: scheme.textMuted }}>Select category</span>
      }
      renderOption={(opt) => renderRow(opt)}
    />
  );
}
