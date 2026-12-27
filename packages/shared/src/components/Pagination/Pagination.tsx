import type { ComponentType, ReactNode } from 'react';

/** `H` is the type of address the router link takes, for example an object with parameters. */
export interface PaginationLinkProps<H = string> {
  href: H;
  className?: string;
  'aria-label'?: string;
  'aria-current'?: 'page';
  children: ReactNode;
}

export interface PaginationProps<H = string> {
  page: number;
  total_pages: number;
  hrefOf: (page: number) => H;
  /** Name of the whole navigation. */
  label: string;
  previousLabel: string;
  nextLabel: string;
  /** Accessible name of a number, for example "Page 3". */
  pageLabel: (page: number) => string;
  /** Router link (e.g. the localized `Link`). Defaults to a plain anchor. */
  linkComponent?: ComponentType<PaginationLinkProps<H>>;
  className?: string;
}

function DefaultLink({ children, ...props }: PaginationLinkProps) {
  return <a {...props}>{children}</a>;
}

/** The first, the last and the nearby pages. */
const visiblePages = (page: number, total: number) =>
  [...new Set([1, page - 1, page, page + 1, total])].filter(
    (number) => number >= 1 && number <= total,
  );

const base =
  'flex h-10 min-w-10 items-center justify-center rounded-lg border px-3 text-sm transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const other = 'border-border bg-white text-text-primary hover:bg-primary-50';

/** Links to the pages of a list. They are ordinary links, so they can be shared. */
export function Pagination<H = string>({
  page,
  total_pages,
  hrefOf,
  label,
  previousLabel,
  nextLabel,
  pageLabel,
  linkComponent: Link = DefaultLink as ComponentType<PaginationLinkProps<H>>,
  className = '',
}: PaginationProps<H>) {
  if (total_pages <= 1) return null;
  const pages = visiblePages(page, total_pages);
  return (
    <nav
      aria-label={label}
      className={`flex flex-wrap items-center justify-center gap-2 ${className}`}
    >
      {page > 1 ? (
        <Link href={hrefOf(page - 1)} aria-label={previousLabel} className={`${base} ${other}`}>
          <span aria-hidden="true">←</span>
        </Link>
      ) : null}
      {pages.map((number, index) => (
        <span key={number} className="flex items-center gap-2">
          {index && number - pages[index - 1]! > 1 ? (
            <span aria-hidden="true" className="text-text-secondary">
              …
            </span>
          ) : null}
          <Link
            href={hrefOf(number)}
            aria-label={pageLabel(number)}
            aria-current={number === page ? 'page' : undefined}
            className={`${base} ${number === page ? 'border-primary bg-primary-50 font-semibold text-primary-700' : other}`}
          >
            {number}
          </Link>
        </span>
      ))}
      {page < total_pages ? (
        <Link href={hrefOf(page + 1)} aria-label={nextLabel} className={`${base} ${other}`}>
          <span aria-hidden="true">→</span>
        </Link>
      ) : null}
    </nav>
  );
}
