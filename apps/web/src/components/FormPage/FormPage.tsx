import { Typography } from '@salonhub/shared/components';
import type { ReactNode } from 'react';

/** Narrow centered page of the forms. Without a title the content brings its own heading. */
export function FormPage({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-8 px-4 py-8">
      {title ? (
        <Typography variant="title-l" as="h1" className="text-center">
          {title}
        </Typography>
      ) : null}
      {children}
    </main>
  );
}
