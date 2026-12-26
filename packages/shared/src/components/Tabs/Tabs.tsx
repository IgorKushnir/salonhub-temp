'use client';

import { type KeyboardEvent, type ReactNode, useId, useRef } from 'react';

export interface Tab<K extends string = string> {
  key: K;
  label: string;
  /** Marks the tab: something in it has to be corrected. */
  invalid?: boolean;
  content: ReactNode;
}

export interface TabsProps<K extends string = string> {
  'aria-label': string;
  tabs: Tab<K>[];
  value: K;
  onChange: (key: K) => void;
  /** Read by screen readers after the label of a tab with an error. */
  invalidLabel?: string;
}

/** Tabs whose contents all stay mounted, so nothing typed is lost when the user moves between them. */
export function Tabs<K extends string = string>({
  tabs,
  value,
  onChange,
  invalidLabel,
  ...rest
}: TabsProps<K>) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent) => {
    const current = tabs.findIndex((tab) => tab.key === value);
    const last = tabs.length - 1;
    const target = {
      ArrowRight: current === last ? 0 : current + 1,
      ArrowLeft: current === 0 ? last : current - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    onChange(tabs[target]!.key);
    list.current?.querySelectorAll<HTMLElement>('[role="tab"]')[target]?.focus();
  };

  return (
    <div>
      <div
        ref={list}
        role="tablist"
        aria-label={rest['aria-label']}
        onKeyDown={onKeyDown}
        className="flex border-b border-border"
      >
        {tabs.map(({ key, label, invalid }) => {
          const active = key === value;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              id={`${id}-${key}`}
              aria-selected={active}
              aria-controls={`${id}-${key}-panel`}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(key)}
              className={`-mb-px min-h-12 min-w-0 flex-1 cursor-pointer border-b-2 bg-transparent px-2 py-2 text-sm break-words transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:text-base ${
                active
                  ? 'border-primary font-semibold text-primary'
                  : 'border-transparent text-text-primary hover:bg-primary-50'
              }`}
            >
              {label}
              {invalid ? (
                <>
                  <span
                    aria-hidden="true"
                    className="ml-1 inline-block size-2 rounded-full bg-danger align-middle"
                  />{' '}
                  <span className="sr-only">{invalidLabel}</span>
                </>
              ) : null}
            </button>
          );
        })}
      </div>
      {tabs.map(({ key, content }) => (
        <div
          key={key}
          role="tabpanel"
          id={`${id}-${key}-panel`}
          aria-labelledby={`${id}-${key}`}
          hidden={key !== value}
          className="pt-6"
        >
          {content}
        </div>
      ))}
    </div>
  );
}
