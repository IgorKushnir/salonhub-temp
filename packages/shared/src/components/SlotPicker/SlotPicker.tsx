'use client';

import { useId } from 'react';

export interface SlotGroup {
  label: string;
  /** `label` is the time as people read it. */
  slots: { value: string; label: string }[];
}

export interface SlotPickerProps {
  label: string;
  /** Parts of the day. Those without slots are left out. */
  groups: SlotGroup[];
  value: string | null;
  onChange: (value: string) => void;
  /** Error message. Also marks the group invalid. */
  error?: string;
}

/** Start times in groups, of which one can be chosen: with the keyboard, by the arrow keys. */
export function SlotPicker({ label, groups, value, onChange, error }: SlotPickerProps) {
  const id = useId();
  return (
    <fieldset
      role="radiogroup"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      className="m-0 min-w-0 border-0 p-0"
    >
      <legend className="mb-3 p-0 text-title-m font-semibold text-text-primary">{label}</legend>
      <div className="flex flex-col gap-4">
        {groups.map((group, index) =>
          group.slots.length ? (
            <div key={group.label} role="group" aria-labelledby={`${id}-${index}`}>
              <p id={`${id}-${index}`} className="m-0 mb-2 text-sm text-text-secondary">
                {group.label}
              </p>
              <div className="flex flex-wrap gap-2">
                {group.slots.map((slot) => (
                  <label
                    key={slot.value}
                    className={`flex h-10 min-w-18 cursor-pointer items-center justify-center rounded-lg border px-3 text-sm transition-colors duration-200 ease-in-out has-focus-visible:ring-2 has-focus-visible:ring-primary-200 ${
                      slot.value === value
                        ? 'border-primary bg-primary text-white'
                        : 'border-border bg-white text-text-primary hover:border-primary-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name={id}
                      value={slot.value}
                      checked={slot.value === value}
                      onChange={() => onChange(slot.value)}
                      className="sr-only"
                    />
                    {slot.label}
                  </label>
                ))}
              </div>
            </div>
          ) : null,
        )}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="m-0 mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
