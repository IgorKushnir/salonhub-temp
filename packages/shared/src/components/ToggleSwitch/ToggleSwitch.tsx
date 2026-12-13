export interface ToggleSwitchOption<V extends string = string> {
  value: V;
  label: string;
}

export type ToggleSwitchVariant = 'joined' | 'pills';

export interface ToggleSwitchProps<V extends string = string> {
  options: ToggleSwitchOption<V>[];
  value: V;
  onChange: (value: V) => void;
  /**
   * `joined`: 46px buttons separated by dividers, active one grey (Day / Week).
   * `pills`: 32px buttons inside a padded frame, active one filled with the primary colour (Week / Month, Income / Visits).
   */
  variant?: ToggleSwitchVariant;
  'aria-label'?: string;
  className?: string;
}

/** Button group where exactly one option is active. */
export function ToggleSwitch<V extends string = string>({
  options,
  value,
  onChange,
  variant = 'joined',
  className = '',
  ...rest
}: ToggleSwitchProps<V>) {
  const pills = variant === 'pills';
  return (
    <div
      role="radiogroup"
      aria-label={rest['aria-label']}
      className={`inline-flex border border-border ${pills ? 'rounded-lg p-1' : 'overflow-hidden rounded-xl'} ${className}`}
    >
      {options.map((option, i) => {
        const active = option.value === value;
        const shape = pills
          ? `h-8 min-w-24 flex-1 rounded-lg px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              active ? 'bg-primary text-white' : 'bg-transparent text-text-primary hover:bg-primary-50'
            }`
          : `h-[46px] px-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
              i > 0 ? 'border-l border-border' : ''
            } ${active ? 'bg-surface-muted text-text-primary' : 'bg-white text-text-primary hover:bg-primary-50'}`;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`cursor-pointer text-base transition-colors duration-200 ease-in-out ${shape}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
