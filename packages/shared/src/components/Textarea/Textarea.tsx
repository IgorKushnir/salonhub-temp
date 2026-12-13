import { useId, type ComponentProps } from 'react';
import { Field, controlClasses } from '../Field';

export interface TextareaProps extends Omit<ComponentProps<'textarea'>, 'value' | 'defaultValue'> {
  value: string;
  label?: string;
  hint?: string;
  error?: string;
  /** Also enforced on the control. Shows an `n / max` counter. */
  maxLength?: number;
  /** Classes for the outer field. */
  className?: string;
}

/** Multi-line input with an optional character counter. */
export function Textarea({
  value,
  label,
  hint,
  error,
  maxLength,
  className = '',
  id,
  disabled,
  rows = 4,
  ...rest
}: TextareaProps) {
  const autoId = useId();
  const textareaId = id ?? autoId;
  const describedBy = error ? `${textareaId}-error` : hint ? `${textareaId}-hint` : undefined;

  return (
    <Field htmlFor={textareaId} label={label} hint={hint} error={error} className={className}>
      <div className={controlClasses(Boolean(error), disabled)}>
        <textarea
          {...rest}
          id={textareaId}
          value={value}
          rows={rows}
          maxLength={maxLength}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="block min-h-24 w-full resize-y bg-transparent p-4 text-base text-inherit outline-none placeholder:text-text-muted"
        />
      </div>
      {maxLength !== undefined ? (
        <p aria-hidden="true" className="m-0 text-right text-base text-text-secondary">
          {value.length} / {maxLength}
        </p>
      ) : null}
    </Field>
  );
}
