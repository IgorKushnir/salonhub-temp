import type { ComponentType, ReactNode } from 'react';

export interface SidebarItem {
  key: string;
  label: string;
  href: string;
  icon?: ReactNode;
  active?: boolean;
}

export interface SidebarLinkProps {
  href: string;
  className?: string;
  onClick?: () => void;
  'aria-current'?: 'page';
  children: ReactNode;
}

export interface SidebarProps {
  items: SidebarItem[];
  /** Accessible label for the navigation landmark. */
  label: string;
  /** Label for the close button shown in the mobile drawer. */
  closeLabel: string;
  /** Mobile drawer state. Ignored from the `lg` breakpoint up, where the sidebar is always visible. */
  open?: boolean;
  onClose?: () => void;
  /** Router link (e.g. the localized `Link`). Defaults to a plain anchor. */
  linkComponent?: ComponentType<SidebarLinkProps>;
  /** Extra content rendered above the menu (e.g. a mini calendar). */
  header?: ReactNode;
  className?: string;
}

function DefaultLink({ children, ...props }: SidebarLinkProps) {
  return <a {...props}>{children}</a>;
}

const itemBase =
  'flex min-h-12 items-center gap-2 border-r-2 py-3 pr-3 pl-6 text-base transition-colors duration-200 ease-in-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary';
const itemActive = 'border-primary bg-primary-50 text-primary';
const itemIdle = 'border-transparent text-text-primary hover:bg-primary-50 hover:text-primary';

/**
 * Responsive navigation sidebar.
 * - `lg` and up: fixed 232px column with a right border.
 * - Below `lg`: off-canvas drawer toggled with `open`, with a backdrop and close button.
 */
export function Sidebar({
  items,
  label,
  closeLabel,
  open = false,
  onClose,
  linkComponent: Link = DefaultLink,
  header,
  className = '',
}: SidebarProps) {
  return (
    <>
      <div
        data-testid="sidebar-backdrop"
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-black/40 transition-opacity duration-200 lg:hidden ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />
      <nav
        aria-label={label}
        data-open={open}
        className={`fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-border bg-white pt-4 transition-[transform,visibility] duration-200 ease-in-out lg:w-58 lg:translate-x-0 lg:pt-7 ${
          open ? 'translate-x-0' : '-translate-x-full max-lg:invisible'
        } ${className}`}
      >
        <button
          type="button"
          aria-label={closeLabel}
          onClick={onClose}
          className="mr-4 mb-2 ml-auto flex size-10 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-primary-50 lg:hidden"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        </button>
        {header ? <div className="border-b border-border pb-4">{header}</div> : null}
        <ul className="m-0 list-none p-0">
          {items.map((item) => (
            <li key={item.key}>
              <Link
                href={item.href}
                onClick={onClose}
                aria-current={item.active ? 'page' : undefined}
                className={`${itemBase} ${item.active ? itemActive : itemIdle}`}
              >
                {item.icon ? (
                  <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center">
                    {item.icon}
                  </span>
                ) : null}
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
