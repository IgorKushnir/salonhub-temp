import type { ReactNode } from 'react';
import { Button } from '../Button';
import { ToggleSwitch, type ToggleSwitchOption } from '../ToggleSwitch';

export interface CalendarToolbarProps<V extends string = string> {
  /** Current range, e.g. "Sun, 13 December". */
  title: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  prevLabel: string;
  nextLabel: string;
  todayLabel: string;
  views?: ToggleSwitchOption<V>[];
  view?: V;
  onViewChange?: (view: V) => void;
  viewsLabel?: string;
  /** Extra controls (employee select, "create" button…), placed after the title. */
  children?: ReactNode;
  className?: string;
}

const arrow =
  'flex size-10 cursor-pointer items-center justify-center border border-border bg-white text-text-primary transition-colors duration-200 hover:bg-primary-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary';

function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d={direction === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Navigation row above a calendar: prev/next, Today, range title, view switch and custom actions. */
export function CalendarToolbar<V extends string = string>({
  title,
  onPrev,
  onNext,
  onToday,
  prevLabel,
  nextLabel,
  todayLabel,
  views,
  view,
  onViewChange,
  viewsLabel,
  children,
  className = '',
}: CalendarToolbarProps<V>) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-3 ${className}`}>
      <div className="flex items-center gap-4">
        <div className="flex">
          <button type="button" aria-label={prevLabel} onClick={onPrev} className={`${arrow} rounded-l-lg`}>
            <Chevron direction="left" />
          </button>
          <button type="button" aria-label={nextLabel} onClick={onNext} className={`${arrow} -ml-px rounded-r-lg`}>
            <Chevron direction="right" />
          </button>
        </div>
        <Button variant="primary-outline" onClick={onToday}>
          {todayLabel}
        </Button>
      </div>
      <h2 className="order-first w-full text-lg font-semibold text-text-primary sm:order-none sm:w-auto sm:flex-1 lg:flex-none">
        {title}
      </h2>
      <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
        {children}
        {views && view !== undefined && onViewChange ? (
          <ToggleSwitch aria-label={viewsLabel} options={views} value={view} onChange={onViewChange} />
        ) : null}
      </div>
    </div>
  );
}
