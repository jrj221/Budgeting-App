import { useEffect, useRef, useState } from 'react';
import { useAppTheme } from '../../contexts/theme-context';

/**
 * A small numeric input that lets the user freely clear/retype the value. A plain controlled
 * `<input type="number">` that clamps (e.g. `Math.max(1, Number(value))`) on every keystroke
 * snaps an emptied field straight back to the minimum before the user can type a replacement
 * digit — clearing "4" to type "6" produces "1" then "16" instead of "6". This defers clamping
 * to blur, so the field can sit empty mid-edit.
 */
export function NumberField({
  value,
  min = 1,
  onCommit,
  width = 56,
}: {
  value: number;
  min?: number;
  onCommit: (value: number) => void;
  width?: number;
}) {
  const { scheme } = useAppTheme();
  const [text, setText] = useState(String(value));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(String(value));
  }, [value]);

  return (
    <input
      type="number"
      min={min}
      value={text}
      onFocus={() => {
        focused.current = true;
      }}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        focused.current = false;
        const parsed = Math.max(min, Math.floor(Number(text) || 0));
        setText(String(parsed));
        onCommit(parsed);
      }}
      style={{
        width,
        padding: '6px 8px',
        borderRadius: 'var(--radius-sm)',
        border: `1px solid ${scheme.border}`,
        backgroundColor: scheme.surface,
        color: scheme.text,
      }}
    />
  );
}
