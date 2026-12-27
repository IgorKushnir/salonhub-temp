'use client';

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export type ToastTone = 'success' | 'error';

export interface Toaster {
  success: (text: string) => void;
  error: (text: string) => void;
}

/** How long a toast stays, in milliseconds. An error takes longer to read. */
export const TOAST_DURATIONS: Record<ToastTone, number> = { success: 5000, error: 8000 };

const tones: Record<ToastTone, string> = {
  success: 'border-success bg-success-50 text-success-700',
  error: 'border-danger bg-danger-50 text-danger-800',
};

interface Item {
  id: number;
  tone: ToastTone;
  text: string;
}

const ToastContext = createContext<Toaster | null>(null);

export function useToast(): Toaster {
  const toaster = useContext(ToastContext);
  if (!toaster) throw new Error('useToast must be used inside <ToastProvider>');
  return toaster;
}

export interface ToastProviderProps {
  /** Accessible label of the close button of every toast. */
  closeLabel: string;
  children?: ReactNode;
}

/** Shows messages at the top right, below the header and above dialogs. */
export function ToastProvider({ closeLabel, children }: ToastProviderProps) {
  const [items, setItems] = useState<Item[]>([]);
  const [mounted, setMounted] = useState(false);
  const lastId = useRef(0);

  useEffect(() => setMounted(true), []);

  const toaster = useMemo<Toaster>(() => {
    const show = (tone: ToastTone) => (text: string) => {
      const id = ++lastId.current;
      setItems((shown) => [...shown, { id, tone, text }]);
    };
    return { success: show('success'), error: show('error') };
  }, []);

  const close = (id: number) => setItems((shown) => shown.filter((item) => item.id !== id));

  // Both regions are always there: a screen reader notices only what appears inside one.
  const region = (tone: ToastTone, politeness: 'polite' | 'assertive') => (
    <div aria-live={politeness} data-testid={`toasts-${tone}`} className="flex flex-col gap-2">
      {items
        .filter((item) => item.tone === tone)
        .map((item) => (
          <Toast key={item.id} item={item} closeLabel={closeLabel} onClose={() => close(item.id)} />
        ))}
    </div>
  );

  return (
    <ToastContext.Provider value={toaster}>
      {children}
      {mounted
        ? createPortal(
            <div className="pointer-events-none fixed top-24 right-4 left-4 z-60 flex max-h-[calc(100vh-7rem)] flex-col gap-2 overflow-y-auto sm:left-auto sm:w-96">
              {region('error', 'assertive')}
              {region('success', 'polite')}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}

function Toast({ item, closeLabel, onClose }: { item: Item; closeLabel: string; onClose: () => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const remaining = useRef(TOAST_DURATIONS[item.tone]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (paused) return;
    const started = Date.now();
    const timer = setTimeout(() => closeRef.current(), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - started;
    };
  }, [paused]);

  return (
    <div
      data-tone={item.tone}
      // A click must not take the focus out of a dialog below: its Escape and Tab would stop working.
      onMouseDown={(event) => event.preventDefault()}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      className={`pointer-events-auto flex items-start gap-3 rounded-lg border p-4 shadow-xl ${tones[item.tone]}`}
    >
      <p className="m-0 min-w-0 flex-1 text-sm break-words">{item.text}</p>
      <button
        type="button"
        aria-label={closeLabel}
        onClick={onClose}
        className="-m-1 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-primary"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
