'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm } from 'react-hook-form';
import {
  DUPLICATE_NAME_MESSAGE,
  MAX_DISCOUNTS,
  type SaveDiscountsInput,
  SaveDiscountsSchema,
} from '../../schemas/discount';
import { Button } from '../Button';
import { DiscountRowEditor, type DiscountRowLabels } from '../DiscountRowEditor';
import { Notice } from '../Notice';

export interface DiscountListLabels extends DiscountRowLabels {
  add: string;
  save: string;
  empty: string;
  saving: string;
  nameInvalid: string;
  sizeInvalid: string;
  duplicate: string;
}

export interface DiscountListEditorProps {
  /** The list as it is saved now. */
  initial: SaveDiscountsInput['discounts'];
  onSave: (input: SaveDiscountsInput) => void;
  saving?: boolean;
  /** Message of a failed save. */
  error?: string;
  labels: DiscountListLabels;
}

/** Edits the whole list of ready discounts and saves it at once. */
export function DiscountListEditor({
  initial,
  onSave,
  saving = false,
  error,
  labels,
}: DiscountListEditorProps) {
  const form = useForm<SaveDiscountsInput>({
    resolver: zodResolver(SaveDiscountsSchema),
    defaultValues: { discounts: initial },
    shouldFocusError: false,
  });
  const { control, handleSubmit, setValue, watch, formState } = form;
  const { errors, isSubmitted } = formState;
  const { fields, append, remove } = useFieldArray({ control, name: 'discounts' });
  const rows = watch('discounts');

  const change = (index: number, next: SaveDiscountsInput['discounts'][number]) => {
    const options = { shouldDirty: true, shouldValidate: isSubmitted };
    setValue(`discounts.${index}.name`, next.name, options);
    setValue(`discounts.${index}.type`, next.type, options);
    setValue(`discounts.${index}.size`, next.size, options);
  };

  const nameError = (index: number): string | undefined => {
    const error = errors.discounts?.[index]?.name;
    if (!error) return undefined;
    return error.message === DUPLICATE_NAME_MESSAGE ? labels.duplicate : labels.nameInvalid;
  };
  const sizeError = (index: number): string | undefined =>
    errors.discounts?.[index]?.size || errors.discounts?.[index]?.type
      ? labels.sizeInvalid
      : undefined;

  return (
    <form
      noValidate
      onSubmit={handleSubmit((input) => onSave(input))}
      className="flex flex-col gap-6"
    >
      {fields.length === 0 ? <p className="m-0 text-text-secondary">{labels.empty}</p> : null}
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {fields.map((field, index) => {
          const row = rows?.[index] ?? field;
          return (
            <li key={field.id}>
              <DiscountRowEditor
                id={`discount-${index}`}
                value={{ name: row.name, type: row.type, size: row.size }}
                onChange={(next) => change(index, next)}
                onRemove={() => remove(index)}
                labels={labels}
                nameError={nameError(index)}
                sizeError={sizeError(index)}
              />
            </li>
          );
        })}
      </ul>
      <div>
        <Button
          type="button"
          variant="secondary-outline"
          disabled={fields.length >= MAX_DISCOUNTS}
          onClick={() => append({ name: '', type: 'PERCENT', size: 0 })}
        >
          {labels.add}
        </Button>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button type="submit" variant="primary-bold" disabled={saving}>
        {saving ? labels.saving : labels.save}
      </Button>
    </form>
  );
}
