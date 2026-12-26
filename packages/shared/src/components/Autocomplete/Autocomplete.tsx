'use client';

import { type KeyboardEvent, useId, useState } from 'react';
import { Input, type InputProps } from '../Input';

export interface AutocompleteProps<S extends { label: string }> extends Omit<
  InputProps,
  'value' | 'defaultValue' | 'onChange' | 'onSelect' | 'role'
> {
  value: string;
  /** The user typed; any text is accepted. */
  onChange: (value: string) => void;
  /** Suggestions for the current text. */
  suggestions: S[];
  /** The user chose a suggestion. Its label is not written into the field automatically. */
  onSelect: (suggestion: S) => void;
  /** Announced to screen readers when the suggestions change, for example `3 suggestions`. */
  status?: string;
}

/** Text field with suggestions below it. Unlike `Select`, the user may ignore them. */
export function Autocomplete<S extends { label: string }>({
  value,
  onChange,
  suggestions,
  onSelect,
  status,
  className = '',
  ...input
}: AutocompleteProps<S>) {
  const listId = useId();
  /** Closed by Escape, by a choice or by leaving the field, until the user types again. */
  const [closed, setClosed] = useState(true);
  const [active, setActive] = useState(-1);
  const open = !closed && suggestions.length > 0;
  // The list may have become shorter since the arrow key was pressed.
  const current = open && active < suggestions.length ? active : -1;

  const close = () => {
    setClosed(true);
    setActive(-1);
  };
  const choose = (suggestion: S) => {
    close();
    onSelect(suggestion);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!suggestions.length) return;
      event.preventDefault();
      setClosed(false);
      const last = suggestions.length - 1;
      if (event.key === 'ArrowDown') setActive(current >= last ? 0 : current + 1);
      else setActive(current <= 0 ? last : current - 1);
    } else if (event.key === 'Enter') {
      // Without an active suggestion Enter submits the form as in any other field.
      if (current < 0) return;
      event.preventDefault();
      choose(suggestions[current]!);
    } else if (event.key === 'Escape' && open) {
      event.stopPropagation();
      close();
    }
  };

  return (
    <div className={`relative ${className}`}>
      <Input
        {...input}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={current >= 0 ? `${listId}-${current}` : undefined}
        autoComplete="off"
        value={value}
        onChange={(event) => {
          setClosed(false);
          setActive(-1);
          onChange(event.target.value);
        }}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          close();
          input.onBlur?.(event);
        }}
      />
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={input.label}
          // The label takes the first line, so the list starts below the control.
          className={`absolute left-0 z-50 m-0 max-h-72 w-full list-none overflow-y-auto rounded-xl bg-white p-0 shadow-xl ${
            input.label ? 'top-20' : 'top-14'
          }`}
        >
          {suggestions.map((suggestion, index) => (
            <li
              key={`${index}-${suggestion.label}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === current}
              // Keeps the focus in the field, so that it does not close before the click.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(suggestion)}
              className={`flex min-h-12 cursor-pointer items-center px-4 py-3 text-base break-words text-text-primary transition-colors duration-200 hover:bg-primary-50 ${
                index === current ? 'bg-primary-50' : ''
              }`}
            >
              {suggestion.label}
            </li>
          ))}
        </ul>
      ) : null}
      <span role="status" className="sr-only">
        {closed ? '' : status}
      </span>
    </div>
  );
}
