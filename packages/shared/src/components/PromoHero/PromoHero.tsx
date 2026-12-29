import type { ReactNode } from 'react';
import { Typography } from '../Typography';

export interface PromoHeroProps {
  title: string;
  children: ReactNode;
  /** A button or a link that looks like one. */
  action: ReactNode;
}

/** Opening of a page that presents something: the headline of the page over a soft gradient. */
export function PromoHero({ title, children, action }: PromoHeroProps) {
  return (
    <section className="flex flex-col items-center gap-6 bg-linear-to-bl from-primary-200 via-white to-secondary-100 px-4 py-16 text-center lg:py-28">
      <Typography variant="title-xl" className="max-w-3xl lg:text-display">
        {title}
      </Typography>
      <p className="m-0 max-w-xl text-text-secondary">{children}</p>
      {action}
    </section>
  );
}
