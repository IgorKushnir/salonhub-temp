'use client';

import { useId } from 'react';
import { controlClasses } from '../Field';

export interface DurationInputProps {
  label: string;
  /** Minutes; null while nothing was chosen. */
  value: number | null;
  onChange: (value: number) => void;
  hoursLabel: string;
  minutesLabel: string;
  hint?: string;
  /** Error message. Also marks both fields invalid. */
  error?: string;
}

const range = (count: number, step = 1) => Array.from({ length: count }, (_, i) => i * step);
const HOURS = range(24);
const MINUTES = range(12, 5);
/** A value saved in another way, such as 47 minutes, stays available. */
const including = (values: number[], value: number) =>
  values.includes(value) ? values : [...values, value].sort((a, b) => a - b);

/** Hours, and minutes in steps of 5. */
export function DurationInput({
  label,
  value,
  onChange,
  hoursLabel,
  minutesLabel,
  hint,
  error,
}: DurationInputProps) {
  const id = useId();
  const total = value ?? 0;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const message = error ?? hint;

  const part = (
    name: string,
    current: number,
    values: number[],
    change: (part: number) => void,
  ) => (
    <label className="flex items-center gap-2 text-base text-text-primary">
      <select
        aria-label={`${label}: ${name}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? `${id}-message` : undefined}
        value={current}
        onChange={(event) => change(Number(event.target.value))}
        className={`h-12 min-w-18 cursor-pointer px-3 text-base outline-none ${controlClasses(Boolean(error))}`}
      >
        {including(values, current).map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
      <span aria-hidden="true">{name}</span>
    </label>
  );

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-1 p-0 text-sm text-text-primary">{label}</legend>
      <div className="flex flex-wrap gap-4">
        {part(hoursLabel, hours, HOURS, (next) => onChange(next * 60 + minutes))}
        {part(minutesLabel, minutes, MINUTES, (next) => onChange(hours * 60 + next))}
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
