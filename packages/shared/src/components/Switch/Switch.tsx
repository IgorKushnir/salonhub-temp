import type { InputHTMLAttributes, ReactNode } from 'react';

export interface SwitchProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'role' | 'onChange' | 'checked' | 'children'
> {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Label. */
  children: ReactNode;
}

/** On/off control. To choose between two named options use `ToggleSwitch`. */
export function Switch({
  checked,
  onChange,
  children,
  disabled,
  className = '',
  ...inputProps
}: SwitchProps) {
  return (
    <label
      className={`flex min-h-10 items-center gap-3 text-base text-text-primary ${
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
      } ${className}`}
    >
      <input
        {...inputProps}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${
          checked ? 'bg-primary' : 'bg-text-muted'
        }`}
      >
        <span
          className={`size-5 rounded-full bg-white transition-transform duration-200 ${
            checked ? 'translate-x-5' : ''
          }`}
        />
      </span>
      <span className="min-w-0 break-words">{children}</span>
    </label>
  );
}
