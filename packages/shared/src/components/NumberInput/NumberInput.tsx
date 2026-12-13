'use client';

import { useState } from 'react';
import { parseNumberText, sanitizeNumberText } from '../../utils/mask';
import { Input, type InputProps } from '../Input';

export interface NumberInputProps
  extends Omit<InputProps, 'value' | 'defaultValue' | 'onChange' | 'type' | 'min' | 'max'> {
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  /** Digits allowed after the decimal point. Defaults to 0 (integers). */
  decimals?: number;
}

/** Text field that only accepts numbers. Reports `null` while empty; clamps to `min`/`max` on blur. */
export function NumberInput({ value, onChange, min, max, decimals = 0, onBlur, ...rest }: NumberInputProps) {
  const allowNegative = min === undefined || min < 0;
  const [text, setText] = useState(value === null ? '' : String(value));
  const [prev, setPrev] = useState(value);

  // Follow external changes, but keep what the user is typing ("1." stays "1.").
  if (value !== prev) {
    setPrev(value);
    if (value !== parseNumberText(text)) setText(value === null ? '' : String(value));
  }

  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));

  return (
    <Input
      {...rest}
      inputMode={decimals > 0 ? 'decimal' : 'numeric'}
      value={text}
      onChange={(e) => {
        const next = sanitizeNumberText(e.target.value, { decimals, allowNegative });
        setText(next);
        const parsed = parseNumberText(next);
        if (parsed !== value) onChange(parsed);
      }}
      onBlur={(e) => {
        const parsed = parseNumberText(text);
        if (parsed === null) {
          setText('');
        } else {
          const clamped = clamp(parsed);
          setText(String(clamped));
          if (clamped !== value) onChange(clamped);
        }
        onBlur?.(e);
      }}
    />
  );
}
