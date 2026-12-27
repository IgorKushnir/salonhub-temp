'use client';

import { useId } from 'react';

export interface RatingInputProps {
  label: string;
  /** Accessible name of each star, for example "4 of 5". */
  starLabel: (stars: number) => string;
  /** From 1 to 5; 0 selects nothing. */
  value: number;
  onChange: (stars: number) => void;
  /** Error message. Also marks the group invalid. */
  error?: string;
}

const STARS = [1, 2, 3, 4, 5];

/** A choice of one to five stars: radio buttons, so arrows and screen readers work. */
export function RatingInput({ label, starLabel, value, onChange, error }: RatingInputProps) {
  const id = useId();
  return (
    <fieldset
      role="radiogroup"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      className="m-0 min-w-0 border-0 p-0"
    >
      <legend className="mb-1 p-0 text-sm text-text-primary">{label}</legend>
      <div className="flex">
        {STARS.map((stars) => (
          <label
            key={stars}
            className="flex size-11 cursor-pointer items-center justify-center rounded-lg has-focus-visible:ring-2 has-focus-visible:ring-primary-200"
          >
            <input
              type="radio"
              name={id}
              value={stars}
              checked={stars === value}
              onChange={() => onChange(stars)}
              aria-label={starLabel(stars)}
              className="sr-only"
            />
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
              className={`size-8 ${stars <= value ? 'text-rating' : 'text-disabled'}`}
            >
              <path d="m10 1.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L1.6 7.7l5.8-.8Z" />
            </svg>
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="m-0 mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
