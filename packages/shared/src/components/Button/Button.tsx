import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant =
  | 'primary-bold'
  | 'secondary-bold'
  | 'primary-outline'
  | 'secondary-outline'
  | 'destructive-bold'
  | 'destructive-outline'
  | 'ghost';

const variants: Record<ButtonVariant, string> = {
  'primary-bold':
    'border-transparent bg-primary text-white hover:bg-primary-700 active:bg-primary-800',
  'secondary-bold':
    'border-transparent bg-secondary text-white hover:bg-secondary-600 active:bg-secondary-700',
  'primary-outline':
    'border-primary bg-transparent text-primary hover:bg-primary-50 active:bg-primary-100',
  'secondary-outline':
    'border-secondary bg-transparent text-secondary hover:bg-secondary-50 active:bg-secondary-100',
  'destructive-bold':
    'border-transparent bg-danger text-white hover:bg-danger-700 active:bg-danger-800',
  'destructive-outline':
    'border-danger bg-transparent text-danger hover:bg-danger-50 active:bg-danger-100',
  ghost:
    'border-transparent bg-transparent text-text-primary hover:bg-primary-50 active:bg-primary-100',
};

const disabledStyle = 'cursor-default border-transparent bg-disabled text-disabled-text';

export type ButtonSize = 's' | 'm' | 'l' | 'xl';

const sizes: Record<ButtonSize, string> = {
  s: 'h-8 px-3 text-xs',
  m: 'h-10 px-4 text-sm',
  l: 'h-12 px-6 text-base',
  xl: 'h-14 px-8 text-base',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Stretch to the full width of the container. */
  full?: boolean;
}

/** The look of a button, also for a link that leads where a button would act. */
export function buttonClasses({
  variant = 'primary-bold',
  size = 'm',
  full = false,
  disabled = false,
}: Pick<ButtonProps, 'variant' | 'size' | 'full' | 'disabled'> = {}) {
  return `items-center justify-center gap-2 rounded-lg border transition-colors duration-200 ease-in-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${full ? 'flex w-full' : 'inline-flex'} ${sizes[size]} ${disabled ? disabledStyle : `cursor-pointer ${variants[variant]}`}`;
}

export function Button({
  variant = 'primary-bold',
  size = 'm',
  full = false,
  disabled,
  type = 'button',
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`${buttonClasses({ variant, size, full, disabled })} ${className}`}
      {...props}
    />
  );
}
