import type { ComponentType, ReactNode } from 'react';
import { Icon, type IconName } from '../Icon';

export interface MenuPanelItem {
  key: string;
  label: string;
  icon?: IconName;
  /** Renders a link when set, otherwise a button. */
  href?: string;
  onSelect?: () => void;
  /** Makes the row one choice of several, drawn with a radio mark instead of a chevron. */
  checked?: boolean;
}

export interface MenuPanelLinkProps {
  href: string;
  className?: string;
  onClick?: () => void;
  'aria-current'?: 'true';
  children: ReactNode;
}

export interface MenuPanelProps {
  /** Rows that belong together share a card. Empty groups are left out. */
  groups: MenuPanelItem[][];
  title?: string;
  /** Router link (e.g. the localized `Link`). Defaults to a plain anchor. */
  linkComponent?: ComponentType<MenuPanelLinkProps>;
}

function DefaultLink({ children, ...props }: MenuPanelLinkProps) {
  return <a {...props}>{children}</a>;
}

const rowClass =
  'flex min-h-14 w-full cursor-pointer items-center gap-2 py-4 text-left text-base text-text-primary focus-visible:outline-2 focus-visible:outline-primary';

/** Full-width menu of a small screen: cards of rows. The caller places it and decides when. */
export function MenuPanel({ groups, title, linkComponent: Link = DefaultLink }: MenuPanelProps) {
  return (
    <div className="flex flex-col gap-4 px-4 py-8">
      {title ? <p className="m-0 text-title-l font-semibold text-text-primary">{title}</p> : null}
      {groups
        .filter((items) => items.length > 0)
        .map((items) => (
          <ul
            key={items[0]!.key}
            className="m-0 list-none divide-y divide-border rounded-xl bg-surface-page px-4 py-0"
          >
            {items.map((item) => {
              const content = (
                <>
                  {item.icon ? <Icon name={item.icon} /> : null}
                  <span className="flex-1">{item.label}</span>
                  {item.checked === undefined ? (
                    <Icon name="chevron-right" className="size-4" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`size-4 shrink-0 rounded-full bg-white ${
                        item.checked ? 'border-4 border-text-primary' : 'border border-text-muted'
                      }`}
                    />
                  )}
                </>
              );
              const current = item.checked ? 'true' : undefined;
              return (
                <li key={item.key}>
                  {item.href ? (
                    <Link
                      href={item.href}
                      aria-current={current}
                      onClick={item.onSelect}
                      className={rowClass}
                    >
                      {content}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      aria-current={current}
                      onClick={item.onSelect}
                      className={rowClass}
                    >
                      {content}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        ))}
    </div>
  );
}
