'use client';

import { useId, useState } from 'react';
import { Field } from '../Field';

export interface OtpInputProps {
  /** Only digits, at most `length` of them. */
  value: string;
  onChange: (value: string) => void;
  label: string;
  error?: string;
  length?: number;
  disabled?: boolean;
  /** For a step that has just replaced another one. */
  autoFocus?: boolean;
  className?: string;
}

/**
 * One-time code drawn as separate boxes. Underneath it is a single input, so typing, pasting,
 * deleting, SMS autofill and screen readers work as in any other field.
 */
export function OtpInput({
  value,
  onChange,
  label,
  error,
  length = 6,
  disabled,
  autoFocus,
  className = '',
}: OtpInputProps) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, length - 1);

  return (
    <Field htmlFor={id} label={label} error={error} className={className}>
      <div className="relative flex justify-between gap-2">
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            aria-hidden="true"
            data-testid="otp-box"
            className={`flex h-12 min-w-0 flex-1 items-center justify-center rounded-lg border text-title-l transition-colors duration-200 ${
              disabled ? 'bg-surface-muted text-text-muted' : 'bg-white text-text-primary'
            } ${
              error
                ? 'border-danger'
                : focused && i === active
                  ? 'border-primary ring-2 ring-primary-200'
                  : 'border-border'
            }`}
          >
            {value[i]}
          </span>
        ))}
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={value}
          disabled={disabled}
          autoFocus={autoFocus}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, length))}
          className="absolute inset-0 w-full cursor-text opacity-0 disabled:cursor-default"
        />
      </div>
    </Field>
  );
}
