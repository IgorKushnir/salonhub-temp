import type { ChangeEvent, ReactNode, RefObject } from 'react';

export interface SelectTriggerProps {
  triggerRef: RefObject<HTMLButtonElement | null>;
  open: boolean;
  icon?: ReactNode;
  controlSize?: 'm' | 'l';
  children: ReactNode;
  disabled?: boolean;
  controls?: string;
  ariaLabel?: string;
  onClick: () => void;
}

export function SelectTrigger({
  triggerRef,
  open,
  icon,
  controlSize = 'm',
  children,
  disabled,
  controls,
  ariaLabel,
  onClick,
}: SelectTriggerProps) {
  return (
    <button
      ref={triggerRef}
      type="button"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className={`flex ${controlSize === 'l' ? 'h-14' : 'h-12'} w-full cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 text-left text-base text-text-primary transition-colors duration-200 ease-in-out focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
        open
          ? 'border-primary ring-2 ring-primary-200'
          : 'border-border hover:bg-primary-50 focus-visible:border-primary'
      }`}
    >
      {icon ? (
        <span
          aria-hidden="true"
          className="flex size-5 shrink-0 items-center justify-center text-text-secondary"
        >
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <svg
        viewBox="0 0 10 6"
        aria-hidden="true"
        className={`size-2.5 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="M1 1l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export interface SelectPanelProps {
  id: string;
  panelRef: RefObject<HTMLDivElement | null>;
  multiselectable?: boolean;
  label?: string;
  /** Optional search field rendered above the listbox. */
  search?: ReactNode;
  children: ReactNode;
}

export function SelectPanel({
  id,
  panelRef,
  multiselectable,
  label,
  search,
  children,
}: SelectPanelProps) {
  return (
    <div
      ref={panelRef}
      className="absolute top-14 left-0 z-50 w-full min-w-56 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl bg-white shadow-xl"
    >
      {search}
      <div
        id={id}
        role="listbox"
        aria-label={label}
        aria-multiselectable={multiselectable || undefined}
        className="max-h-72 overflow-y-auto"
      >
        {children}
      </div>
    </div>
  );
}

export interface SelectSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

/** Search field rendered at the top of a panel. Lives outside the listbox so it is not an option. */
export function SelectSearch({ value, onChange, placeholder }: SelectSearchProps) {
  return (
    <div className="flex h-12 items-center gap-2 border-b border-border px-4">
      <svg
        viewBox="0 0 20 20"
        aria-hidden="true"
        className="size-5 shrink-0 text-text-secondary"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <circle cx="9" cy="9" r="5.5" />
        <path d="M13.5 13.5L17 17" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        // Enter here searches the options; it must not submit the form around the select.
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault();
        }}
        className="h-full min-w-0 flex-1 bg-transparent text-base text-text-primary outline-none placeholder:text-text-secondary"
      />
    </div>
  );
}

export function SelectEmpty({ children }: { children: ReactNode }) {
  return <div className="px-4 py-3 text-base text-text-secondary">{children}</div>;
}
