'use client';

import { PageHeader } from '@salonhub/shared/components';
import { type ReactNode, useState } from 'react';
import { PageSlotsContext } from '@/components/PageSlots';

export interface PrivatePageProps {
  /** Without a title the content brings its own heading. */
  title?: string;
  description?: string;
  /** For forms and short lists, which are hard to read across a wide screen. */
  narrow?: boolean;
  children: ReactNode;
}

/** A page of a signed-in user: a header and cards on a muted background. */
export function PrivatePage({ title, description, narrow = false, children }: PrivatePageProps) {
  const [back, setBack] = useState<HTMLElement | null>(null);
  const [actions, setActions] = useState<HTMLElement | null>(null);
  return (
    <main className="min-h-full bg-surface-page">
      <div
        className={`mx-auto flex w-full flex-col gap-6 px-4 py-8 lg:px-8 ${narrow ? 'max-w-3xl' : 'max-w-6xl'}`}
      >
        {title ? (
          <PageSlotsContext value={{ back, actions }}>
            <PageHeader
              title={title}
              description={description}
              back={<span ref={setBack} className="flex empty:hidden" />}
              actions={<div ref={setActions} className="contents" />}
            />
            {children}
          </PageSlotsContext>
        ) : (
          children
        )}
      </div>
    </main>
  );
}
