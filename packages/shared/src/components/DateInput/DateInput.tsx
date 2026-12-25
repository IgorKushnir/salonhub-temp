'use client';

import { useState } from 'react';
import { formatDateMask, isoToDateText, parseDateText } from '../../utils/mask';
import { Calendar, type CalendarProps } from '../Calendar';
import { Input, type InputProps } from '../Input';
import { useDropdown } from '../Select/useDropdown';

export interface DateInputProps extends Omit<InputProps, 'value' | 'defaultValue' | 'onChange' | 'type' | 'min' | 'max'> {
  /** ISO date `YYYY-MM-DD`, or `''` when empty or not a valid date yet. */
  value: string;
  onChange: (value: string) => void;
  /** Tells a form about text that is not a valid date (`true`), because its value is `''` too. */
  onInvalidChange?: (invalid: boolean) => void;
  /** Earliest / latest allowed date (ISO). Typed dates outside the range count as invalid. */
  min?: string;
  max?: string;
  /** Accessible name of the button that opens the calendar. */
  calendarLabel: string;
  /** Labels and locale for the popup calendar. */
  calendarProps: Pick<CalendarProps, 'prevLabel' | 'nextLabel' | 'locale' | 'weekStartsOn'>;
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" strokeLinecap="round" />
    </svg>
  );
}

/** `DD/MM/YYYY` text field with a calendar popup. Works with ISO strings. */
export function DateInput({
  value,
  onChange,
  onInvalidChange,
  min,
  max,
  calendarLabel,
  calendarProps,
  placeholder = 'DD/MM/YYYY',
  className = '',
  ...rest
}: DateInputProps) {
  const { open, setOpen, close, rootRef, triggerRef, panelRef, onKeyDown } = useDropdown();
  const [text, setText] = useState(isoToDateText(value));
  const [prev, setPrev] = useState(value);

  if (value !== prev) {
    setPrev(value);
    if (value !== (parseDateText(text, min, max) ?? '')) setText(isoToDateText(value));
  }

  return (
    <div
      ref={rootRef}
      className={`relative ${className}`}
      onKeyDown={(e) => {
        // Arrow keys move the caret inside the field; only Escape/Tab are handled here.
        if (e.key === 'Escape' || e.key === 'Tab') onKeyDown(e);
      }}
    >
      <Input
        {...rest}
        inputMode="numeric"
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          const masked = formatDateMask(e.target.value);
          setText(masked);
          const next = parseDateText(masked, min, max) ?? '';
          if (next !== value) onChange(next);
          onInvalidChange?.(masked !== '' && next === '');
        }}
        endAdornment={
          <button
            ref={triggerRef}
            type="button"
            aria-label={calendarLabel}
            aria-haspopup="dialog"
            aria-expanded={open}
            disabled={rest.disabled}
            onClick={() => setOpen(!open)}
            className="flex size-8 cursor-pointer items-center justify-center rounded-md text-text-secondary transition-colors duration-200 hover:bg-primary-50 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default"
          >
            <CalendarIcon />
          </button>
        }
      />
      {open ? (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={calendarLabel}
          className="absolute top-full right-0 z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl bg-white py-4 shadow-xl"
        >
          <Calendar
            {...calendarProps}
            value={value || null}
            onChange={(iso) => {
              if ((min && iso < min) || (max && iso > max)) return;
              setText(isoToDateText(iso));
              onChange(iso);
              onInvalidChange?.(false);
              close();
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
