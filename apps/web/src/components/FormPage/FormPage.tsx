import { Typography } from '@salonhub/shared/components';
import type { ReactNode } from 'react';

export interface FormPageProps {
  title?: string;
  /** For pages with a table. */
  wide?: boolean;
  children: ReactNode;
}

/** Centered page, narrow for forms. Without a title the content brings its own heading. */
export function FormPage({ title, wide = false, children }: FormPageProps) {
  return (
    <main
      className={`mx-auto flex w-full flex-col gap-8 px-4 py-8 ${wide ? 'max-w-6xl' : 'max-w-lg'}`}
    >
      {title ? (
        <Typography variant="title-l" as="h1" className="text-center">
          {title}
        </Typography>
      ) : null}
      {children}
    </main>
  );
}
