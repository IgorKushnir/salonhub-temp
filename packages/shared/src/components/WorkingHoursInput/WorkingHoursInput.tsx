'use client';

import { useId } from 'react';
import { Checkbox } from '../Checkbox';
import { controlClasses } from '../Field';

export interface WorkingDay {
  /** ISO weekday: Monday is 1. */
  weekday: number;
  /** `HH:mm`; null on a closed day. */
  opens_at: string | null;
  closes_at: string | null;
  is_closed: boolean;
}

export interface WorkingHoursInputProps {
  /** One entry per shown day, in the order they are shown. */
  value: WorkingDay[];
  onChange: (value: WorkingDay[]) => void;
  weekdayLabel: (weekday: number) => string;
  opensLabel: string;
  closesLabel: string;
  closedLabel: string;
  /** Error messages by the position of the day. */
  errors?: (string | undefined)[];
}

const STEP_MIN = 30;
const TIMES = Array.from({ length: (24 * 60) / STEP_MIN }, (_, i) => {
  const minutes = i * STEP_MIN;
  return [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':');
});
/** Hours of a day that becomes open. */
const OPEN = { opens_at: '09:00', closes_at: '19:00', is_closed: false };
const CLOSED = { opens_at: null, closes_at: null, is_closed: true };

/** Weekdays with a checkbox for an open day and its opening and closing time. */
export function WorkingHoursInput({
  value,
  onChange,
  weekdayLabel,
  opensLabel,
  closesLabel,
  closedLabel,
  errors = [],
}: WorkingHoursInputProps) {
  const id = useId();
  const change = (index: number, changes: Partial<WorkingDay>) =>
    onChange(value.map((day, i) => (i === index ? { ...day, ...changes } : day)));

  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {value.map((day, index) => {
        const weekday = weekdayLabel(day.weekday);
        const error = errors[index];
        const errorId = `${id}-${day.weekday}-error`;
        const time = (field: 'opens_at' | 'closes_at', label: string) => (
          <TimeSelect
            label={`${weekday}: ${label}`}
            value={day[field] ?? ''}
            onChange={(next) => change(index, { [field]: next })}
            describedBy={error ? errorId : undefined}
          />
        );
        return (
          <li key={day.weekday} className="border-b border-border py-3 last:border-b-0">
            <div className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-2">
              <Checkbox
                checked={!day.is_closed}
                onChange={(open) => change(index, open ? OPEN : CLOSED)}
                className="min-w-32 flex-1 text-base text-text-primary"
              >
                {weekday}
              </Checkbox>
              {day.is_closed ? (
                <span className="text-base text-text-secondary">{closedLabel}</span>
              ) : (
                <span className="flex items-center gap-2">
                  {time('opens_at', opensLabel)}
                  <span aria-hidden="true">–</span>
                  {time('closes_at', closesLabel)}
                </span>
              )}
            </div>
            {error ? (
              <p id={errorId} role="alert" className="m-0 mt-1 text-xs text-danger">
                {error}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A native select: with 48 choices it opens at the chosen one, finds a time by typing and uses the
 * time wheel on a phone.
 */
function TimeSelect({
  label,
  value,
  onChange,
  describedBy,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  describedBy?: string;
}) {
  // A time saved in another way, such as 09:10, stays available.
  const times = !value || TIMES.includes(value) ? TIMES : [...TIMES, value].sort();
  return (
    <select
      aria-label={label}
      aria-invalid={describedBy ? true : undefined}
      aria-describedby={describedBy}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`h-12 cursor-pointer px-2 text-base outline-none ${controlClasses(Boolean(describedBy))}`}
    >
      {times.map((time) => (
        <option key={time}>{time}</option>
      ))}
    </select>
  );
}
