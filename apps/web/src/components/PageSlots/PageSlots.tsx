'use client';

import { createContext, type ReactNode, useContext } from 'react';
import { createPortal } from 'react-dom';

/**
 * Places around a page that its content fills, because only the content knows what belongs there.
 * `undefined` means there is no such place, `null` that it is not on the screen yet.
 */
export interface Slots {
  back?: HTMLElement | null;
  actions?: HTMLElement | null;
}

export const PageSlotsContext = createContext<Slots>({});
export const AsideContext = createContext<HTMLElement | null>(null);

interface SlotProps {
  children: ReactNode;
}

/** The main action of the page. Stays where it is written when the page has no header for it. */
export function PageActions({ children }: SlotProps) {
  const { actions } = useContext(PageSlotsContext);
  if (actions === undefined) return children;
  return actions && createPortal(children, actions);
}

/** Extra content of the side menu, shown only where there is one. */
export function PageAside({ children }: SlotProps) {
  const aside = useContext(AsideContext);
  return aside && createPortal(children, aside);
}
