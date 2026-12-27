import type { ReactNode } from 'react';

export interface EmptyStateProps {
  /** What there is none of. */
  children: ReactNode;
  /** What the user can do about it. */
  actions?: ReactNode;
}

/** Stands where a list would be when there is nothing to list. */
export function EmptyState({ children, actions }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border px-4 py-10 text-center">
      <p role="note" className="m-0 text-base text-text-secondary">
        {children}
      </p>
      {actions}
    </div>
  );
}
