import type { ReactNode } from 'react';

export interface PanelProps {
  title: string;
  /** Controls at the end of the title row. */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** A bordered section of a page under its own heading (e.g. a chart or a list of statistics). */
export function Panel({ title, actions, children, className = '' }: PanelProps) {
  return (
    <section className={`min-w-0 rounded-xl border border-border bg-white p-4 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-base font-semibold text-text-primary">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}
