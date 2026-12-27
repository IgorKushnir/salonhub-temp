import type { ComponentType, ReactNode } from 'react';

/** `H` is the type of address the router link takes, for example an object with parameters. */
export interface BreadcrumbsLinkProps<H = string> {
  href: H;
  className?: string;
  children: ReactNode;
}

export interface BreadcrumbsProps<H = string> {
  /** Name of the whole navigation. */
  label: string;
  /** From the home page to the current one, which has no `href`. */
  items: { label: string; href?: H }[];
  /** Router link (e.g. the localized `Link`). Defaults to a plain anchor. */
  linkComponent?: ComponentType<BreadcrumbsLinkProps<H>>;
  className?: string;
}

function DefaultLink({ children, ...props }: BreadcrumbsLinkProps) {
  return <a {...props}>{children}</a>;
}

/** Where the page is, with links to the levels above. */
export function Breadcrumbs<H = string>({
  label,
  items,
  linkComponent: Link = DefaultLink as ComponentType<BreadcrumbsLinkProps<H>>,
  className = '',
}: BreadcrumbsProps<H>) {
  return (
    <nav aria-label={label} className={`text-sm ${className}`}>
      <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
        {items.map((item, index) => (
          <li key={item.label} className="flex min-w-0 items-center gap-2 break-words">
            {index ? (
              <span aria-hidden="true" className="text-text-muted">
                ›
              </span>
            ) : null}
            {item.href === undefined ? (
              <span aria-current="page" className="text-text-primary">
                {item.label}
              </span>
            ) : (
              <Link href={item.href} className="text-text-secondary hover:text-primary">
                {item.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
