'use client';

import type { DiscountType } from '../../schemas/discount';
import { Button } from '../Button';
import { Input } from '../Input';
import { Select } from '../Select';

/** A row as the list shows it. `size` is a percent, or minor units of the currency for a fixed amount. */
export interface DiscountRowValue {
  name: string;
  type: DiscountType;
  size: number;
}

export interface DiscountRowLabels {
  name: string;
  size: string;
  type: string;
  percent: string;
  fixed: string;
  remove: string;
}

export interface DiscountRowEditorProps {
  /** Prefix of the ids of the controls in the row. */
  id: string;
  value: DiscountRowValue;
  onChange: (next: DiscountRowValue) => void;
  onRemove: () => void;
  labels: DiscountRowLabels;
  nameError?: string;
  sizeError?: string;
}

/** A percent is shown as it is; a fixed amount in whole hryvnia (`20000` → `200`). */
const toText = ({ type, size }: DiscountRowValue) =>
  size ? String(type === 'FIXED_AMOUNT' ? size / 100 : size) : '';

/** Empty or not a number becomes `0`, which the list refuses on save. */
const fromText = (type: DiscountType, text: string): number => {
  const amount = Math.round(Number(text));
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return type === 'FIXED_AMOUNT' ? amount * 100 : amount;
};

/** One row of the discount list: name, size, type and a remove button. Controlled by the list. */
export function DiscountRowEditor({
  id,
  value,
  onChange,
  onRemove,
  labels,
  nameError,
  sizeError,
}: DiscountRowEditorProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <Input
        id={`${id}-name`}
        label={labels.name}
        value={value.name}
        error={nameError}
        className="min-w-0 flex-1"
        onChange={(event) => onChange({ ...value, name: event.target.value })}
      />
      <div className="flex gap-3">
        <Input
          id={`${id}-size`}
          label={labels.size}
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          value={toText(value)}
          error={sizeError}
          className="w-32"
          onChange={(event) =>
            onChange({ ...value, size: fromText(value.type, event.target.value) })
          }
        />
        <div className="flex flex-col gap-1">
          <span className="text-sm text-text-primary">{labels.type}</span>
          <Select<DiscountType>
            aria-label={labels.type}
            options={[
              { value: 'PERCENT', label: labels.percent },
              { value: 'FIXED_AMOUNT', label: labels.fixed },
            ]}
            value={value.type}
            onChange={(type) => onChange({ ...value, type, size: 0 })}
          />
        </div>
      </div>
      <Button type="button" variant="ghost" onClick={onRemove}>
        {labels.remove}
      </Button>
    </div>
  );
}
