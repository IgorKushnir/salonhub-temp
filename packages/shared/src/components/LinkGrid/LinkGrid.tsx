import type { ComponentType, ReactNode } from 'react';

/** `H` is the type of address the router link takes, for example an object with parameters. */
export interface LinkGridLinkProps<H = string> {
  href: H;
  className?: string;
  children: ReactNode;
}

export interface LinkGridProps<H = string> {
  links: { key: string; label: string; href: H }[];
  /** Router link (e.g. the localized `Link`). Defaults to a plain anchor. */
  linkComponent?: ComponentType<LinkGridLinkProps<H>>;
  className?: string;
}

function DefaultLink({ children, ...props }: LinkGridLinkProps) {
  return <a {...props}>{children}</a>;
}

/** Many plain links in columns, such as cities. */
export function LinkGrid<H = string>({
  links,
  linkComponent: Link = DefaultLink as ComponentType<LinkGridLinkProps<H>>,
  className = '',
}: LinkGridProps<H>) {
  return (
    <ul
      className={`m-0 grid list-none grid-cols-2 gap-x-4 gap-y-3 p-0 text-sm sm:grid-cols-3 lg:grid-cols-4 ${className}`}
    >
      {links.map(({ key, label, href }) => (
        <li key={key} className="min-w-0 break-words">
          <Link href={href} className="text-text-primary hover:text-primary">
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
