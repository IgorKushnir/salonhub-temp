'use client';

import { useMemo, useState } from 'react';
import {
  addMonths,
  isSameMonth,
  monthGrid,
  parseISODate,
  startOfMonth,
  todayISO,
} from '../../utils/date';

export interface CalendarProps {
  /** Selected date as `YYYY-MM-DD`. */
  value: string | null;
  onChange: (date: string) => void;
  /** BCP 47 locale for month and weekday names, e.g. `uk` or `en`. */
  locale?: string;
  weekStartsOn?: 0 | 1;
  /** Override "today" (defaults to the current date). */
  today?: string;
  prevLabel: string;
  nextLabel: string;
  /** First day of the shown month. Without it the calendar keeps the month itself. */
  month?: string;
  /** Called with the first day of the newly shown month. */
  onMonthChange?: (month: string) => void;
  /** Dates that cannot be chosen. They stay focusable, so that screen readers can explain them. */
  isDisabled?: (date: string) => boolean;
  /** Any date of the first and the last month that can be shown. */
  minMonth?: string;
  maxMonth?: string;
  className?: string;
  /** `l` is for a calendar that is the main thing of a page. */
  size?: 's' | 'l';
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path
        d={direction === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Compact month grid used as a date picker. */
export function Calendar({
  value,
  onChange,
  locale = 'en',
  weekStartsOn = 1,
  today,
  prevLabel,
  nextLabel,
  month: controlledMonth,
  onMonthChange,
  isDisabled,
  minMonth,
  maxMonth,
  className = '',
  size = 's',
}: CalendarProps) {
  const isLarge = size === 'l';
  const todayDate = today ?? todayISO();
  const [ownMonth, setMonth] = useState(() => startOfMonth(value ?? todayDate));
  const [syncedValue, setSyncedValue] = useState(value);

  // Follow the selected date when it moves to another month (e.g. picked from outside).
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (value && !isSameMonth(value, ownMonth)) setMonth(startOfMonth(value));
  }

  const month = controlledMonth ?? ownMonth;
  const isFirst = Boolean(minMonth && month <= startOfMonth(minMonth));
  const isLast = Boolean(maxMonth && month >= startOfMonth(maxMonth));

  const days = useMemo(() => monthGrid(month, weekStartsOn), [month, weekStartsOn]);

  const { title, weekdays, dayLabel } = useMemo(() => {
    const monthFmt = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
    const parts = monthFmt.formatToParts(parseISODate(month));
    const name = parts.find((p) => p.type === 'month')?.value ?? '';
    const year = parts.find((p) => p.type === 'year')?.value ?? '';
    const weekdayFmt = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    // 2024-01-01 is a Monday, so day 0 (Dec 31) is a Sunday.
    const names = Array.from({ length: 7 }, (_, i) =>
      weekdayFmt.format(new Date(2024, 0, (weekStartsOn === 1 ? 1 : 0) + i)),
    );
    const full = new Intl.DateTimeFormat(locale, { dateStyle: 'full' });
    return {
      title: `${capitalize(name)} ${year}`,
      weekdays: names,
      dayLabel: (iso: string) => full.format(parseISODate(iso)),
    };
  }, [locale, month, weekStartsOn]);

  const go = (delta: number) => {
    const next = addMonths(month, delta);
    setMonth(next);
    onMonthChange?.(next);
  };

  const navButton = (disabled: boolean) =>
    `flex size-6 items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-primary ${
      disabled
        ? 'cursor-default text-disabled-text'
        : 'cursor-pointer text-text-primary hover:bg-primary-50'
    }`;

  return (
    <div className={`w-full select-none px-4 ${className}`}>
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          aria-label={prevLabel}
          disabled={isFirst}
          onClick={() => go(-1)}
          className={navButton(isFirst)}
        >
          <Chevron direction="left" />
        </button>
        <div
          aria-live="polite"
          className={`${isLarge ? 'text-title-l' : 'text-sm'} font-semibold text-text-primary`}
        >
          {title}
        </div>
        <button
          type="button"
          aria-label={nextLabel}
          disabled={isLast}
          onClick={() => go(1)}
          className={navButton(isLast)}
        >
          <Chevron direction="right" />
        </button>
      </div>
      <div
        className={`mb-1 grid grid-cols-7 text-center ${isLarge ? 'text-sm font-semibold text-text-primary' : 'text-xs text-text-secondary'}`}
        aria-hidden="true"
      >
        {weekdays.map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>
      <div className={`grid grid-cols-7 ${isLarge ? 'gap-y-2' : 'gap-y-0.5'}`}>
        {days.map((iso) => {
          const selected = iso === value;
          const isToday = iso === todayDate;
          const disabled = isDisabled?.(iso) ?? false;
          return (
            <button
              key={iso}
              type="button"
              aria-label={dayLabel(iso)}
              aria-pressed={selected}
              aria-current={isToday ? 'date' : undefined}
              aria-disabled={disabled || undefined}
              onClick={() => {
                if (!disabled) onChange(iso);
              }}
              className={`mx-auto flex ${isLarge ? 'size-10 text-sm' : 'size-7 text-xs'} ${disabled ? 'cursor-default' : 'cursor-pointer'} items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${
                selected
                  ? 'bg-primary text-white'
                  : disabled
                    ? `text-disabled-text ${isToday ? 'font-semibold' : ''}`
                    : `hover:bg-primary-50 ${isToday ? 'font-semibold text-primary' : 'text-text-primary'}`
              }`}
            >
              {Number(iso.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
