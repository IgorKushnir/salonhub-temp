'use client';

import { useId } from 'react';

export interface RadioGroupOption<V extends string = string> {
  value: V;
  label: string;
  /** Second line below the label. */
  description?: string;
}

export interface RadioGroupProps<V extends string = string> {
  label: string;
  options: RadioGroupOption<V>[];
  /** `null`, or a value that is not among the options, selects nothing. */
  value: V | null;
  onChange: (value: V) => void;
  hint?: string;
  /** Error message. Also marks the group invalid. */
  error?: string;
  /** Classes for the list of options, for example grid columns. */
  className?: string;
}

/** Group of cards where one option can be chosen. */
export function RadioGroup<V extends string = string>({
  label,
  options,
  value,
  onChange,
  hint,
  error,
  className = '',
}: RadioGroupProps<V>) {
  const id = useId();
  const message = error ?? hint;
  return (
    <fieldset
      role="radiogroup"
      aria-invalid={error ? true : undefined}
      aria-describedby={message ? `${id}-message` : undefined}
      className="m-0 min-w-0 border-0 p-0"
    >
      <legend className="mb-1 p-0 text-sm text-text-primary">{label}</legend>
      <div className={`grid gap-2 ${className}`}>
        {options.map((option) => (
          <label
            key={option.value}
            className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border bg-white px-4 py-3 text-base text-text-primary transition-colors duration-200 ease-in-out has-focus-visible:ring-2 has-focus-visible:ring-primary-200 ${
              option.value === value
                ? 'border-primary bg-primary-50'
                : error
                  ? 'border-danger'
                  : 'border-border hover:border-primary-300'
            }`}
          >
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              aria-describedby={option.description ? `${id}-${option.value}` : undefined}
              aria-label={option.label}
              className="mt-1 size-4 shrink-0 accent-primary outline-none"
            />
            <span className="min-w-0 break-words">
              {option.label}
              {option.description ? (
                <span
                  id={`${id}-${option.value}`}
                  className="mt-1 block text-sm text-text-secondary"
                >
                  {option.description}
                </span>
              ) : null}
            </span>
          </label>
        ))}
      </div>
      {message ? (
        <p
          id={`${id}-message`}
          role={error ? 'alert' : undefined}
          className={`m-0 mt-1 text-xs ${error ? 'text-danger' : 'text-text-secondary'}`}
        >
          {message}
        </p>
      ) : null}
    </fieldset>
  );
}
