import type { ReactNode } from 'react';

const line = 'h-px flex-1 bg-border';

/** Horizontal line, with optional text in the middle. */
export function Divider({
  children,
  className = '',
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex w-full items-center gap-6 text-text-muted ${className}`}>
      <span aria-hidden="true" className={line} />
      {children}
      {children ? <span aria-hidden="true" className={line} /> : null}
    </div>
  );
}
