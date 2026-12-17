import { formatAmountForEditing, parseTypedAmount } from '@budget/shared';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

type AmountInputProps = {
  digits: string;
  onChangeDigits: (digits: string) => void;
  autoFocus?: boolean;
  /** Called after the value has been committed on blur. */
  onBlur?: () => void;
  /** Font size in px (default 40). */
  size?: number;
  /** Text colour while the field is focused, so it's obvious where you're typing. */
  focusedColor?: string;
  style?: CSSProperties;
};

/**
 * A plain, freely-editable dollar amount field — the user types digits and places their own
 * decimal point, like any normal text input, instead of a calculator-style field that keeps
 * the decimal fixed at the right and shifts digits under it as you type. `digits`/`onChangeDigits`
 * still carry cents-as-a-digit-string to the rest of the app unchanged; only the editing
 * experience changes here.
 */
export function AmountInput({ digits, onChangeDigits, autoFocus, onBlur, size = 40, focusedColor, style }: AmountInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [text, setText] = useState(() => (digits ? formatAmountForEditing(digits) : ''));
  const focused = useRef(false);

  // Keep the field in sync with external changes (e.g. switching which transaction is being
  // edited) but only while the user isn't actively typing in it — otherwise a parent re-render
  // triggered by our own onChangeDigits would stomp mid-edit text like a trailing "12.".
  useEffect(() => {
    if (!focused.current) {
      setText(digits ? formatAmountForEditing(digits) : '');
    }
  }, [digits]);

  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
      <span style={{ fontSize: size, fontWeight: 700, color: isFocused && focusedColor ? focusedColor : style?.color, flexShrink: 0 }}>$</span>
      <input
        value={text}
        onFocus={() => {
          focused.current = true;
          setIsFocused(true);
        }}
        onBlur={() => {
          focused.current = false;
          setIsFocused(false);
          const nextDigits = parseTypedAmount(text);
          setText(nextDigits ? formatAmountForEditing(nextDigits) : '');
          onChangeDigits(nextDigits);
          onBlur?.();
        }}
        onChange={(e) => {
          const raw = e.target.value;
          // Allow only digits and a single decimal point while typing — anything else (letters,
          // extra dots) is dropped rather than rejected outright, so pasting "$12.50" still works.
          const cleaned = raw.replace(/[^\d.]/g, '');
          const firstDot = cleaned.indexOf('.');
          const deduped = firstDot === -1 ? cleaned : cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
          const truncated = firstDot === -1 ? deduped : deduped.slice(0, firstDot + 3);
          setText(truncated);
          onChangeDigits(parseTypedAmount(truncated));
        }}
        inputMode="decimal"
        maxLength={16}
        autoFocus={autoFocus}
        placeholder="0.00"
        style={{
          flex: 1,
          minWidth: 0,
          background: 'none',
          border: 'none',
          padding: 0,
          margin: 0,
          textAlign: 'left',
          cursor: 'text',
          fontSize: size,
          fontWeight: 700,
          fontFamily: 'inherit',
          outline: 'none',
          ...style,
          ...(isFocused && focusedColor ? { color: focusedColor } : {}),
        }}
      />
    </div>
  );
}
