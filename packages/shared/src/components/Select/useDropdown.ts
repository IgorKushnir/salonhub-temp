'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';

const OPTION = '[data-option]';

/** Open/close state, outside-click, Escape and arrow-key navigation shared by the select dropdowns. */
export function useDropdown() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const focusFirstOnOpen = useRef(false);

  const close = useCallback((returnFocus = true) => {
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

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const search = panel?.querySelector<HTMLInputElement>('input[type="search"]');
    if (search) search.focus();
    else if (focusFirstOnOpen.current) {
      const first = panel?.querySelector<HTMLElement>('[data-initial]');
      (first ?? panel?.querySelector<HTMLElement>(OPTION))?.focus();
    }
    focusFirstOnOpen.current = false;
  }, [open]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      close();
      return;
    }
    if (e.key === 'Tab' && open) {
      setOpen(false);
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    if (!open) {
      if (e.key === 'ArrowDown') {
        focusFirstOnOpen.current = true;
        setOpen(true);
      }
      return;
    }
    const panel = panelRef.current;
    const items = Array.from(panel?.querySelectorAll<HTMLElement>(OPTION) ?? []);
    const search = panel?.querySelector<HTMLInputElement>('input[type="search"]');
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') {
      items[Math.min(index + 1, items.length - 1)]?.focus();
    } else if (index <= 0) {
      (search ?? items[items.length - 1])?.focus();
    } else {
      items[index - 1]?.focus();
    }
  };

  return { open, setOpen, close, rootRef, triggerRef, panelRef, onKeyDown };
}
