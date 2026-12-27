import type { ReactNode } from 'react';
import { Typography } from '../Typography';

export interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /** Leads to the page above, shown before the title. */
  back?: ReactNode;
  /** The main actions of the page, at the end of the title row. */
  actions?: ReactNode;
}

/** Top of a page of a signed-in user. Empty slots take no space. */
export function PageHeader({ title, description, back, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {back}
          <Typography variant="title-xl" as="h1" className="min-w-0 break-words">
            {title}
          </Typography>
        </div>
        {description ? (
          <p className="m-0 max-w-xl text-sm text-text-secondary">{description}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3 empty:hidden">{actions}</div>
    </header>
  );
}
