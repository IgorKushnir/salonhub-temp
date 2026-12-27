import { useId, type ComponentProps, type ReactNode } from 'react';
import { Field, controlClasses } from '../Field';

export interface InputProps extends Omit<ComponentProps<'input'>, 'size'> {
  label?: string;
  hint?: string;
  /** Error message. Also marks the input invalid. */
  error?: string;
  /** `l` is for the search of a page. */
  controlSize?: 'm' | 'l';
  startAdornment?: ReactNode;
  endAdornment?: ReactNode;
  /** Classes for the outer field (label + control + message). */
  className?: string;
}

/** Single-line text input: 48px tall, optional label, hint, error and adornments. */
export function Input({
  label,
  hint,
  error,
  controlSize = 'm',
  startAdornment,
  endAdornment,
  className = '',
  id,
  disabled,
  ...rest
}: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <Field htmlFor={inputId} label={label} hint={hint} error={error} className={className}>
      <div
        className={`flex ${controlSize === 'l' ? 'h-14' : 'h-12'} items-center gap-2 px-4 ${controlClasses(Boolean(error), disabled)}`}
      >
        {startAdornment ? (
          <span className="flex shrink-0 items-center text-text-secondary">{startAdornment}</span>
        ) : null}
        <input
          type="text"
          {...rest}
          id={inputId}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-inherit outline-none placeholder:text-text-muted"
        />
        {endAdornment ? (
          <span className="flex shrink-0 items-center text-text-secondary">{endAdornment}</span>
        ) : null}
      </div>
    </Field>
  );
}
