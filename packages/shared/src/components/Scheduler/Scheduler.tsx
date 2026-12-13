'use client';

import { useMemo, type MouseEvent, type ReactNode } from 'react';
import { formatMinutes, layoutEvents, toMinutes, type Placed } from './layout';

export interface SchedulerColumn {
  key: string;
  /** Column heading: a weekday + date for a week view, an employee for a day view. */
  header: ReactNode;
  /** Non-working column, shown as a muted block. */
  closed?: boolean;
  closedLabel?: string;
}

export interface SchedulerEvent {
  id: string;
  columnKey: string;
  /** `HH:mm` */
  start: string;
  /** `HH:mm` */
  end: string;
  title: string;
  subtitle?: string;
}

export interface SchedulerProps {
  columns: SchedulerColumn[];
  events?: SchedulerEvent[];
  /** First visible hour (inclusive). */
  startHour?: number;
  /** Last visible hour (exclusive end of the grid). */
  endHour?: number;
  /** Minutes per row. */
  slotMinutes?: number;
  /** Pixel height of one row. */
  slotHeight?: number;
  /** Minimum column width in px before the grid scrolls horizontally. */
  columnMinWidth?: number;
  /** Click on an empty spot of an open column; `time` is the row start as `HH:mm`. */
  onSlotClick?: (columnKey: string, time: string) => void;
  onEventClick?: (event: SchedulerEvent) => void;
  'aria-label'?: string;
  className?: string;
}

const GUTTER = 64;

type TimedEvent = Omit<SchedulerEvent, 'start' | 'end'> & { start: number; end: number };

/**
 * Time grid with one column per `columns` entry. Works for a week (columns are days)
 * and for a day (columns are employees). Scrolls horizontally when columns do not fit.
 */
export function Scheduler({
  columns,
  events = [],
  startHour = 9,
  endHour = 21,
  slotMinutes = 30,
  slotHeight = 30,
  columnMinWidth = 112,
  onSlotClick,
  onEventClick,
  className = '',
  ...rest
}: SchedulerProps) {
  const startMin = startHour * 60;
  const slots = Math.max(0, Math.round(((endHour - startHour) * 60) / slotMinutes));
  const height = slots * slotHeight;
  const template = `${GUTTER}px repeat(${columns.length}, minmax(${columnMinWidth}px, 1fr))`;

  const byColumn = useMemo(() => {
    const map = new Map<string, Placed<TimedEvent>[]>();
    for (const column of columns) {
      const own = events
        .filter((e) => e.columnKey === column.key)
        .map((e): TimedEvent => ({ ...e, start: toMinutes(e.start), end: toMinutes(e.end) }));
      map.set(column.key, layoutEvents(own));
    }
    return map;
  }, [columns, events]);

  const handleColumnClick = (column: SchedulerColumn, e: MouseEvent<HTMLDivElement>) => {
    if (!onSlotClick || column.closed) return;
    const top = e.currentTarget.getBoundingClientRect().top;
    const slot = Math.min(slots - 1, Math.max(0, Math.floor((e.clientY - top) / slotHeight)));
    onSlotClick(column.key, formatMinutes(startMin + slot * slotMinutes));
  };

  const hourEvery = Math.max(1, Math.round(60 / slotMinutes));

  return (
    <div
      role="region"
      aria-label={rest['aria-label']}
      className={`overflow-x-auto rounded-xl border border-border bg-white ${className}`}
    >
      <div style={{ minWidth: GUTTER + columns.length * columnMinWidth }}>
        <div className="grid border-b border-border" style={{ gridTemplateColumns: template }}>
          <div className="sticky left-0 z-10 bg-white" />
          {columns.map((column) => (
            <div key={column.key} className="flex flex-col items-center justify-center px-2 py-4 text-center">
              {column.header}
            </div>
          ))}
        </div>
        <div className="grid py-3" style={{ gridTemplateColumns: template }}>
          <div className="sticky left-0 z-10 bg-white" style={{ height }} aria-hidden="true">
            {Array.from({ length: slots }, (_, i) => {
              const isHour = i % hourEvery === 0;
              return (
                <div
                  key={i}
                  className={`absolute right-2 -translate-y-1/2 text-xs ${
                    isHour ? 'font-medium text-text-primary' : 'text-text-secondary'
                  }`}
                  style={{ top: i * slotHeight }}
                >
                  {formatMinutes(startMin + i * slotMinutes)}
                </div>
              );
            })}
          </div>
          {columns.map((column) => (
            <div
              key={column.key}
              data-testid={`scheduler-column-${column.key}`}
              onClick={(e) => handleColumnClick(column, e)}
              className={`relative mx-1 ${onSlotClick && !column.closed ? 'cursor-pointer' : ''}`}
              style={{ height }}
            >
              {Array.from({ length: slots }, (_, i) => (
                <div
                  key={i}
                  className={`absolute inset-x-0 border-t ${
                    i % hourEvery === 0 ? 'border-border' : 'border-dashed border-border/60'
                  }`}
                  style={{ top: i * slotHeight }}
                />
              ))}
              {column.closed ? (
                <div className="absolute inset-0 flex items-center justify-center bg-surface-muted text-xs text-text-secondary">
                  {column.closedLabel}
                </div>
              ) : (
                byColumn.get(column.key)?.map(({ item, lane, lanes }) => {
                  const top = ((item.start - startMin) / slotMinutes) * slotHeight;
                  const eventHeight = Math.max(((item.end - item.start) / slotMinutes) * slotHeight, slotHeight / 2);
                  const original = events.find((e) => e.id === item.id)!;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEventClick?.(original);
                      }}
                      className="absolute flex cursor-pointer flex-col items-start overflow-hidden rounded-md border-l-4 border-primary bg-primary-100 px-2 py-1 text-left text-xs text-text-primary transition-colors duration-200 hover:bg-primary-200 focus-visible:outline-2 focus-visible:outline-primary"
                      style={{
                        top,
                        height: eventHeight - 2,
                        left: `${(lane / lanes) * 100}%`,
                        width: `calc(${100 / lanes}% - 2px)`,
                      }}
                    >
                      <span className="w-full truncate font-medium">{item.title}</span>
                      {item.subtitle ? <span className="w-full truncate text-text-secondary">{item.subtitle}</span> : null}
                    </button>
                  );
                })
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
