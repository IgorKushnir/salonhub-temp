import { Typography } from '@salonhub/shared/components';
import { type ReactNode, useId } from 'react';

/** A titled part of the page of one business. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-white p-4 sm:p-6"
    >
      <Typography id={id} variant="title-m" as="h2">
        {title}
      </Typography>
      {children}
    </section>
  );
}

/** Names and values, one below the other on a small screen. */
export function Facts({ items }: { items: [name: string, value: ReactNode][] }) {
  return (
    <dl className="m-0 grid gap-x-6 gap-y-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
      {items.map(([name, value]) => (
        <div key={name} className="min-w-0 sm:contents">
          <dt className="text-text-secondary">{name}</dt>
          <dd className="m-0 min-w-0 whitespace-pre-line">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Opens another site without telling it the address of this page. */
export function OutsideLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  );
}
