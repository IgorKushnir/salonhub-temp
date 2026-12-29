'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

export interface DropdownMenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  /** Renders a link when set, otherwise a button. */
  href?: string;
  onSelect?: () => void;
  /** Destructive action, rendered in the danger colour. */
  danger?: boolean;
  /** The current choice, highlighted. */
  active?: boolean;
}

export interface DropdownMenuLinkProps {
  href: string;
  role?: string;
  tabIndex?: number;
  className?: string;
  onClick?: () => void;
  'aria-current'?: 'true';
  children: ReactNode;
}

export interface DropdownMenuProps {
  /** Content of the trigger button (icon, label…). */
  trigger: ReactNode;
  /** Accessible name of the trigger when its content is not text. */
  triggerLabel?: string;
  items: DropdownMenuItem[];
  /** Appends a chevron to the trigger. Turn it off for an icon-only button. */
  chevron?: boolean;
  /** Which edge of the trigger the menu aligns to. */
  align?: 'start' | 'end';
  /** Router link (e.g. the localized `Link`). Defaults to a plain anchor. */
  linkComponent?: ComponentType<DropdownMenuLinkProps>;
  className?: string;
}

function DefaultLink({ children, ...props }: DropdownMenuLinkProps) {
  return <a {...props}>{children}</a>;
}

const itemClass =
  'flex min-h-12 w-full cursor-pointer items-center gap-2 px-4 py-3 text-left text-base transition-colors duration-200 ease-in-out focus-visible:outline-none';

export function DropdownMenu({
  trigger,
  triggerLabel,
  items,
  chevron = true,
  align = 'end',
  linkComponent: Link = DefaultLink,
  className = '',
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [open]);

  const focusItem = (index: number) => {
    const nodes = menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
    if (!nodes?.length) return;
    nodes[(index + nodes.length) % nodes.length]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      close(true);
      return;
    }
    const nodes = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
    const current = nodes.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        requestAnimationFrame(() => focusItem(0));
      } else focusItem(current + 1);
    } else if (e.key === 'ArrowUp' && open) {
      e.preventDefault();
      focusItem(current <= 0 ? -1 : current - 1);
    } else if (e.key === 'Home' && open) {
      e.preventDefault();
      focusItem(0);
    } else if (e.key === 'End' && open) {
      e.preventDefault();
      focusItem(-1);
    } else if (e.key === 'Tab' && open) {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`} onKeyDown={onKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={triggerLabel}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border bg-white px-3 text-sm text-text-primary transition-colors duration-200 ease-in-out hover:bg-primary-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {trigger}
        {chevron ? (
          <svg
            viewBox="0 0 10 6"
            aria-hidden="true"
            className={`size-2.5 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M1 1l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : null}
      </button>
      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          className={`absolute top-12 z-50 min-w-48 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl bg-white shadow-xl ${
            align === 'end' ? 'right-0' : 'left-0'
          }`}
        >
          {items.map((item) => {
            const color = item.danger
              ? 'text-danger hover:bg-danger-50 focus-visible:bg-danger-50'
              : `text-text-primary hover:bg-primary-50 focus-visible:bg-primary-50 ${
                  item.active ? 'bg-surface-muted' : ''
                }`;
            const content = (
              <>
                {item.icon ? (
                  <span
                    aria-hidden="true"
                    className="flex size-5 shrink-0 items-center justify-center"
                  >
                    {item.icon}
                  </span>
                ) : null}
                <span className="whitespace-nowrap">{item.label}</span>
              </>
            );
            const select = () => {
              item.onSelect?.();
              close(!item.href);
            };
            return item.href ? (
              <Link
                key={item.key}
                href={item.href}
                role="menuitem"
                tabIndex={-1}
                aria-current={item.active ? 'true' : undefined}
                onClick={select}
                className={`${itemClass} ${color}`}
              >
                {content}
              </Link>
            ) : (
              <button
                key={item.key}
                type="button"
                aria-current={item.active ? 'true' : undefined}
                role="menuitem"
                tabIndex={-1}
                onClick={select}
                className={`${itemClass} ${color}`}
              >
                {content}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
