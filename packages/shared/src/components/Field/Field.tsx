import type { ReactNode } from 'react';

export interface FieldProps {
  /** Id of the control; ties the label, hint and error to it. */
  htmlFor: string;
  label?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}

/** Label above a control with a hint or error message below it. */
export function Field({ htmlFor, label, hint, error, children, className = '' }: FieldProps) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label ? (
        <label htmlFor={htmlFor} className="text-sm text-text-primary">
          {label}
        </label>
      ) : null}
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="m-0 text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="m-0 text-xs text-text-secondary">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Border/background classes shared by all text controls. */
export function controlClasses(invalid: boolean, disabled?: boolean) {
  return `rounded-lg border transition-colors duration-200 ease-in-out ${
    disabled ? 'cursor-default border-border bg-surface-muted text-text-muted' : 'bg-white text-text-primary'
  } ${
    invalid
      ? 'border-danger focus-within:ring-2 focus-within:ring-danger-100'
      : disabled
        ? ''
        : 'border-border hover:border-primary-300 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary-200'
  }`;
}
