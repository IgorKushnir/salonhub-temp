'use client';

import type { ReminderUnit } from '../../rules/reminder';
import { Button } from '../Button';
import { Input } from '../Input';
import { Select } from '../Select';

/** One reminder as the page shows it: an amount and a unit, before the visit. */
export interface ReminderRow {
  amount: number;
  unit: ReminderUnit;
}

export interface ReminderOffsetRowsLabels {
  amount: string;
  unit: string;
  add: string;
  /** Turns the row at a position into a text, for example "Remove reminder 2". */
  remove: (position: number) => string;
  /** The unit names, by unit. */
  units: Record<ReminderUnit, string>;
  /** Shown after the reminders when there is no room for another one. */
  full: string;
}

export interface ReminderOffsetRowsProps {
  value: ReminderRow[];
  onChange: (rows: ReminderRow[]) => void;
  labels: ReminderOffsetRowsLabels;
  /** Errors by row position. */
  errors?: (string | undefined)[];
  /** Up to this many reminders. */
  max: number;
  id?: string;
}

const UNITS: ReminderUnit[] = ['MINUTES', 'HOURS', 'DAYS'];

/** The list of reminders before a visit, each as an amount and a unit. Controlled by its parent. */
export function ReminderOffsetRows({
  value,
  onChange,
  labels,
  errors = [],
  max,
  id = 'reminder',
}: ReminderOffsetRowsProps) {
  const update = (index: number, next: ReminderRow) =>
    onChange(value.map((row, position) => (position === index ? next : row)));
  const remove = (index: number) => onChange(value.filter((_, position) => position !== index));

  return (
    <div className="flex flex-col gap-4">
      {value.map((row, index) => (
        <div key={index} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Input
            id={`${id}-${index}-amount`}
            label={labels.amount}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={row.amount ? String(row.amount) : ''}
            error={errors[index]}
            className="w-32"
            onChange={(event) =>
              update(index, { ...row, amount: Math.max(0, Math.round(Number(event.target.value))) })
            }
          />
          <Select
            aria-label={labels.unit}
            options={UNITS.map((unit) => ({ value: unit, label: labels.units[unit] }))}
            value={row.unit}
            onChange={(unit) => update(index, { ...row, unit })}
          />
          <Button type="button" variant="secondary-outline" onClick={() => remove(index)}>
            {labels.remove(index + 1)}
          </Button>
        </div>
      ))}
      {value.length < max ? (
        <div>
          <Button
            type="button"
            variant="secondary-outline"
            onClick={() => onChange([...value, { amount: 1, unit: 'HOURS' }])}
          >
            {labels.add}
          </Button>
        </div>
      ) : (
        <p className="m-0 text-sm text-text-secondary">{labels.full}</p>
      )}
    </div>
  );
}
