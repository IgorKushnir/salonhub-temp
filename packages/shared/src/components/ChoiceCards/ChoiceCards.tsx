'use client';

import { useId } from 'react';
import { CoverImage } from '../CoverImage';

export interface ChoiceCard<V extends string = string> {
  value: V;
  title: string;
  /** Lines below the title. Empty ones are left out. */
  text?: (string | null)[];
  /** Avatar; `null` shows the first letter of the title. */
  image?: string | null;
}

export interface ChoiceCardsProps<V extends string = string> {
  label: string;
  options: ChoiceCard<V>[];
  value: V | null;
  onChange: (value: V) => void;
  /** Error message. Also marks the group invalid. */
  error?: string;
  /** Classes for the list of cards, for example grid columns. */
  className?: string;
}

/** Group of cards with an image, such as people, where one can be chosen. */
export function ChoiceCards<V extends string = string>({
  label,
  options,
  value,
  onChange,
  error,
  className = '',
}: ChoiceCardsProps<V>) {
  const id = useId();
  return (
    <fieldset
      role="radiogroup"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      className="m-0 min-w-0 border-0 p-0"
    >
      <legend className="mb-3 p-0 text-title-m font-semibold text-text-primary">{label}</legend>
      <div className={`grid gap-3 ${className}`}>
        {options.map((option) => {
          const lines = option.text?.filter(Boolean) ?? [];
          return (
            <label
              key={option.value}
              className={`relative flex cursor-pointer items-center gap-4 rounded-xl border bg-white p-4 pr-10 text-text-primary transition-colors duration-200 ease-in-out has-focus-visible:ring-2 has-focus-visible:ring-primary-200 ${
                option.value === value
                  ? 'border-success'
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
                aria-label={option.title}
                aria-describedby={lines.length ? `${id}-${option.value}` : undefined}
                className="sr-only"
              />
              {option.value === value ? (
                <svg
                  viewBox="0 0 20 20"
                  aria-hidden="true"
                  className="absolute top-2 right-2 size-5 text-success"
                >
                  <circle cx="10" cy="10" r="10" fill="currentColor" />
                  <path
                    d="m5.5 10.5 3 3 6-6.5"
                    fill="none"
                    className="stroke-white"
                    strokeWidth="2"
                  />
                </svg>
              ) : null}
              <CoverImage
                src={option.image ?? null}
                name={option.title}
                className="size-14 shrink-0 rounded-full"
              />
              <span className="min-w-0 break-words">
                <span className="block font-semibold">{option.title}</span>
                {lines.length ? (
                  <span id={`${id}-${option.value}`} className="text-sm text-text-secondary">
                    {lines.map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
                  </span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="m-0 mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
