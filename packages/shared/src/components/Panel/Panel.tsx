import type { ReactNode } from 'react';

export interface PanelProps {
  /** Without it the panel is a plain card. */
  title?: string;
  /** Controls at the end of the title row. */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** A card of a page, usually under its own heading (a chart, a list, a part of a form). */
export function Panel({ title, actions, children, className = '' }: PanelProps) {
  return (
    <section className={`min-w-0 rounded-xl border border-border bg-white p-4 sm:p-6 ${className}`}>
      {title ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-title-m font-semibold text-text-primary">{title}</h2>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}
