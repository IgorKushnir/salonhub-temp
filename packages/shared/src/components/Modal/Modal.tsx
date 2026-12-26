'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Rendered under the title, e.g. a status badge. */
  status?: ReactNode;
  /** Accessible label of the close button. */
  closeLabel: string;
  /** Pinned bottom area, usually action buttons. */
  footer?: ReactNode;
  /** `m` is 616px max (forms), `s` is 440px max (confirmations). */
  size?: 's' | 'm';
  /** Close when the dimmed backdrop is clicked. Defaults to true. */
  closeOnBackdrop?: boolean;
  children?: ReactNode;
  className?: string;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Dialogs that are open now, and what the last closed one has to restore. */
let openDialogs = 0;
let pageOverflow = '';

/**
 * Dialog rendered in a portal. Centered on `sm` and up, bottom sheet below.
 * Locks page scroll, traps focus, closes on Escape / backdrop, and restores focus on close.
 */
export function Modal({
  open,
  onClose,
  title,
  status,
  closeLabel,
  footer,
  size = 'm',
  closeOnBackdrop = true,
  children,
  className = '',
}: ModalProps) {
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open || !mounted) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    if (openDialogs++ === 0) {
      pageOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    const panel = panelRef.current;
    (panel?.querySelector<HTMLElement>('[data-autofocus]') ?? panel)?.focus();
    return () => {
      if (--openDialogs === 0) document.body.style.overflow = pageOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open, mounted]);

  if (!open || !mounted) return null;

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (!items.length) {
      e.preventDefault();
      return;
    }
    const first = items[0]!;
    const last = items[items.length - 1]!;
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const onBackdropMouseDown = (e: MouseEvent) => {
    if (closeOnBackdrop && e.target === e.currentTarget) onClose();
  };

  return createPortal(
    <div
      data-testid="modal-backdrop"
      onMouseDown={onBackdropMouseDown}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-6"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={`relative flex max-h-[calc(100%-1.5rem)] w-full flex-col overflow-hidden rounded-t-xl bg-white shadow-xl outline-none sm:max-h-full sm:rounded-xl ${
          size === 's' ? 'sm:max-w-110' : 'sm:max-w-154'
        } ${className}`}
      >
        <div className="flex shrink-0 flex-col items-center gap-1 px-14 py-6 text-center">
          <h2 id={titleId} className="m-0 text-xl leading-6 font-semibold text-text-primary">
            {title}
          </h2>
          {status}
          <button
            type="button"
            aria-label={closeLabel}
            onClick={onClose}
            className="absolute top-4 right-4 flex size-10 cursor-pointer items-center justify-center rounded-lg text-text-primary transition-colors duration-200 hover:bg-primary-50 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
        {footer ? <div className="flex shrink-0 gap-4 border-t border-border p-6">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
