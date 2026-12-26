'use client';

import { useRef, useState } from 'react';
import { Autocomplete, type AutocompleteSuggestion } from '../Autocomplete';
import type { InputProps } from '../Input';

export interface ComboboxOption extends AutocompleteSuggestion {
  value: string;
}

export interface ComboboxProps extends Omit<
  InputProps,
  'value' | 'defaultValue' | 'onChange' | 'onSelect' | 'role' | 'endAdornment'
> {
  /** The chosen option. It does not have to be among `options`. */
  value: ComboboxOption | null;
  onChange: (option: ComboboxOption | null) => void;
  /** What the parent has found for the typed text. They are shown as they are. */
  options: ComboboxOption[];
  onSearchChange: (text: string) => void;
  /** Last line of the list, for example to add what was not found. */
  action?: { label: string; onSelect: (text: string) => void };
  /** Accessible name of the button that removes the choice. */
  clearLabel: string;
  /** Announced to screen readers when the options change. */
  status?: string;
}

/**
 * Text field whose options the parent loads while the user types. Unlike in `Autocomplete`, only an
 * option can be the value: typing removes the choice.
 */
export function Combobox({
  value,
  onChange,
  options,
  onSearchChange,
  action,
  clearLabel,
  status,
  disabled,
  ...input
}: ComboboxProps) {
  const [text, setText] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const search = (next: string) => {
    setText(next);
    onSearchChange(next);
  };

  return (
    <div ref={root}>
      <Autocomplete<AutocompleteSuggestion & { value?: string }>
        {...input}
        openOnClick
        disabled={disabled}
        status={status}
        value={value ? value.label : text}
        onChange={(next) => {
          if (value) onChange(null);
          search(next);
        }}
        // With a choice the list would only repeat it.
        suggestions={value ? [] : [...options, ...(action ? [{ label: action.label }] : [])]}
        onSelect={({ value: chosen }) => {
          const option = options.find((item) => item.value === chosen);
          if (option) {
            search('');
            onChange(option);
          } else action?.onSelect(text);
        }}
        endAdornment={
          value && !disabled ? (
            <button
              type="button"
              aria-label={clearLabel}
              onClick={() => {
                search('');
                onChange(null);
                root.current?.querySelector('input')?.focus();
              }}
              className="flex size-8 cursor-pointer items-center justify-center rounded-md text-text-secondary transition-colors duration-200 hover:bg-primary-50 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>
          ) : null
        }
      />
    </div>
  );
}
