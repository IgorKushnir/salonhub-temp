import type { ComponentType, ReactNode } from 'react';

/** `H` is the type of address the router link takes, for example an object with parameters. */
export interface InfoCardLinkProps<H = string> {
  href: H;
  className?: string;
  children: ReactNode;
}

export interface InfoCardProps<H = string> {
  title: string;
  /** Small icon shown before the title. */
  icon?: ReactNode;
  /** Description or status text. */
  children?: ReactNode;
  /** Makes the whole card a link. */
  href?: H;
  /** Makes the whole card a button. Ignored when `href` is set. */
  onClick?: () => void;
  /** Router link (e.g. the localized `Link`). Defaults to a plain anchor. */
  linkComponent?: ComponentType<InfoCardLinkProps<H>>;
  className?: string;
}

function DefaultLink({ children, ...props }: InfoCardLinkProps) {
  return <a {...props}>{children}</a>;
}

const base = 'block w-full rounded-xl border border-border bg-white p-6 text-left text-text-primary';
const interactive =
  'cursor-pointer transition-colors duration-200 ease-in-out hover:border-primary-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * Card with an icon + title row and a description. Becomes a link or a button
 * when `href` / `onClick` is given. Lay several out with a CSS grid
 * (e.g. `grid gap-4 sm:grid-cols-2 lg:grid-cols-3`).
 */
export function InfoCard<H = string>({
  title,
  icon,
  children,
  href,
  onClick,
  linkComponent: Link = DefaultLink as ComponentType<InfoCardLinkProps<H>>,
  className = '',
}: InfoCardProps<H>) {
  const content = (
    <>
      <span className="flex items-center gap-2">
        {icon ? (
          <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center text-text-secondary">
            {icon}
          </span>
        ) : null}
        <span className="min-w-0 text-base font-semibold break-words">{title}</span>
      </span>
      {children ? <span className="mt-4 block text-base">{children}</span> : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={`${base} ${interactive} ${className}`}>
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${base} ${interactive} ${className}`}>
        {content}
      </button>
    );
  }
  return <div className={`${base} ${className}`}>{content}</div>;
}
