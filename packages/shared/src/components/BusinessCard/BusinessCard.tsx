import type { ComponentType, ReactNode } from 'react';
import { Badge, type BadgeTone } from '../Badge';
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
  /** Color of the type, so that the two kinds can be told apart at a glance. */
  typeTone?: BadgeTone;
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
  typeTone = 'primary-bold',
  category,
  address,
  rating,
  procedures,
  as = 'h3',
  linkComponent: Link = DefaultLink as ComponentType<BusinessCardLinkProps<H>>,
  className = '',
}: BusinessCardProps<H>) {
  return (
    <article className={`group relative flex min-w-0 flex-col gap-3 ${className}`}>
      <CoverImage
        src={image}
        name={name}
        className="aspect-6/5 w-full rounded-xl ring-primary group-focus-within:ring-2"
      />
      <div className="flex flex-1 flex-col items-start gap-1.5">
        <Typography variant="title-m" as={as} className="max-w-full break-words">
          {/* Covers the whole card, so that a screen reader reads the name only. */}
          <Link
            href={href}
            className="text-text-primary group-hover:text-primary after:absolute after:inset-0"
          >
            {name}
          </Link>
        </Typography>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={typeTone}>{type}</Badge>
          <span className="min-w-0 text-sm break-words text-text-secondary">{category}</span>
        </div>
        <p className="m-0 text-sm break-words text-text-secondary">{address}</p>
        {rating ? (
          <span className="flex items-center gap-2 text-sm">
            <Rating value={rating.value} label={rating.label} />
            {rating.text}
          </span>
        ) : null}
        {procedures.length ? (
          <ul className="m-0 mt-auto flex w-full list-none flex-wrap gap-2 p-0 pt-1.5 text-sm">
            {procedures.map((procedure) => (
              <li
                key={procedure.id}
                className="flex max-w-full items-center gap-2 rounded-full border border-border bg-white px-4 py-2"
              >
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
