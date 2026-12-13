'use client';

import { useEffect, useRef, type InputHTMLAttributes, type ReactNode } from 'react';

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'checked' | 'children'> {
  checked: boolean;
  /** Partially selected (e.g. some children of a group). Shown as a dash. */
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  children?: ReactNode;
}

export function Checkbox({
  checked,
  indeterminate = false,
  onChange,
  children,
  className = '',
  style,
  disabled,
  ...inputProps
}: CheckboxProps) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  const on = checked || indeterminate;

  return (
    <label
      style={style}
      className={`flex items-center gap-2 ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${className}`}
    >
      <input
        {...inputProps}
        ref={ref}
        type="checkbox"
        disabled={disabled}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`flex size-4 shrink-0 items-center justify-center rounded border transition-colors duration-200 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${
          on ? 'border-primary bg-primary text-white' : 'border-text-secondary bg-white'
        }`}
      >
        {on ? (
          <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2">
            <path
              d={indeterminate && !checked ? 'M2.5 6h7' : 'M2.5 6.5l2.5 2.5 4.5-5'}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}
      </span>
      {children}
    </label>
  );
}
