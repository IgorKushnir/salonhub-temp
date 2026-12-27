import type { ReactNode } from 'react';
import { Typography } from '../Typography';

export interface BannerProps {
  title: string;
  children: ReactNode;
  /** A button or a link that looks like one. */
  action: ReactNode;
  className?: string;
}

/** Wide invitation in the middle of a page. */
export function Banner({ title, children, action, className = '' }: BannerProps) {
  return (
    <div
      className={`flex flex-col items-center gap-4 rounded-xl bg-linear-to-tr from-primary-200 via-surface-page to-secondary-100 px-6 py-12 text-center ${className}`}
    >
      <Typography variant="title-xl" as="h2">
        {title}
      </Typography>
      <p className="m-0 max-w-xl text-text-secondary">{children}</p>
      <div className="mt-2">{action}</div>
    </div>
  );
}
