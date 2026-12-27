'use client';

import { type ReactNode, useState } from 'react';
import { Button } from '../Button';
import { Sidebar, type SidebarProps } from '../Sidebar';

export interface SideMenuProps extends Omit<SidebarProps, 'open' | 'onClose' | 'className'> {
  /** Label of the button that opens the menu on a small screen. */
  openLabel: string;
  header?: ReactNode;
}

/**
 * Sidebar of a section of the site, below its header: a column from the `lg` breakpoint, a drawer
 * behind a button under it. Put it in a `lg:flex` row before the content.
 */
export function SideMenu({ openLabel, ...sidebar }: SideMenuProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="px-4 pt-4 lg:hidden">
        <Button variant="primary-outline" aria-expanded={open} onClick={() => setOpen(true)}>
          {openLabel}
        </Button>
      </div>
      <Sidebar
        {...sidebar}
        open={open}
        onClose={() => setOpen(false)}
        className="lg:static lg:z-auto lg:shrink-0"
      />
    </>
  );
}
