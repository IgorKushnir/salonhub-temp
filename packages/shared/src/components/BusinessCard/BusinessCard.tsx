import type { ComponentType, ReactNode } from 'react';
import { Badge } from '../Badge';
import { CoverImage } from '../CoverImage';
import { Rating } from '../Rating';
import { Typography } from '../Typography';

/** `H` is the type of address the router link takes, for example an object with parameters. */
export interface BusinessCardLinkProps<H = string> {
  href: H;
  className?: string;
  children: ReactNode;
}

export interface BusinessCardProps<H = string> {
  name: string;
  href: H;
  /** `null` shows a placeholder of the same size. */
  image: string | null;
  /** Salon or independent master. */
  type: string;
  category: string;
  address: string;
  /** Leave it out when there are no reviews. */
  rating?: { value: number; label: string; text: string };
  procedures: { id: string; name: string; price: string }[];
  /** Level of the name in the outline of the page. */
  as?: 'h2' | 'h3';
  /** Router link (e.g. the localized `Link`). Defaults to a plain anchor. */
  linkComponent?: ComponentType<BusinessCardLinkProps<H>>;
  className?: string;
}

function DefaultLink({ children, ...props }: BusinessCardLinkProps) {
  return <a {...props}>{children}</a>;
}

/** Business in a list: what it is, where it is, its rating and a few prices. */
export function BusinessCard<H = string>({
  name,
  href,
  image,
  type,
  category,
  address,
  rating,
  procedures,
  as = 'h3',
  linkComponent: Link = DefaultLink as ComponentType<BusinessCardLinkProps<H>>,
  className = '',
}: BusinessCardProps<H>) {
  return (
    <article
      className={`relative flex flex-col overflow-hidden rounded-xl border border-border bg-white transition-colors duration-200 focus-within:border-primary hover:border-primary-300 ${className}`}
    >
      <CoverImage src={image} name={name} />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="primary">{type}</Badge>
          <span className="min-w-0 text-sm break-words text-text-secondary">{category}</span>
        </div>
        <Typography variant="title-m" as={as} className="break-words">
          {/* Covers the whole card, so that a screen reader reads the name only. */}
          <Link href={href} className="text-text-primary after:absolute after:inset-0">
            {name}
          </Link>
        </Typography>
        {rating ? (
          <span className="flex items-center gap-2 text-sm">
            <Rating value={rating.value} label={rating.label} />
            {rating.text}
          </span>
        ) : null}
        <p className="m-0 text-sm break-words text-text-secondary">{address}</p>
        {procedures.length ? (
          <ul className="m-0 mt-auto flex list-none flex-col gap-1 border-t border-border p-0 pt-2 text-sm">
            {procedures.map((procedure) => (
              <li key={procedure.id} className="flex justify-between gap-4">
                <span className="min-w-0 truncate">{procedure.name}</span>
                <span className="shrink-0 font-semibold">{procedure.price}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </article>
  );
}
