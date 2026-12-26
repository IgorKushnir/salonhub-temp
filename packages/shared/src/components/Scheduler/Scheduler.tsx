'use client';

import { useEffect, useMemo, useRef, type MouseEvent, type ReactNode } from 'react';
import { formatMinutes, toMinutes } from '../../utils/time';
import { layoutEvents, type Placed } from './layout';

export interface SchedulerColumn {
  key: string;
  /** Column heading: a weekday + date for a week view, an employee for a day view. */
  header: ReactNode;
  /** Non-working column: shaded as a whole and named by `closedLabel`. It still takes clicks. */
  closed?: boolean;
  closedLabel?: string;
  /** Clicks on empty places do nothing. Events can still be opened. */
  disabled?: boolean;
  /** Periods outside the working time, `HH:mm` (`24:00` is the end of the day). */
  shaded?: { start: string; end: string }[];
}

export type SchedulerTone = 'primary' | 'success' | 'muted';

export interface SchedulerEvent {
  id: string;
  columnKey: string;
  /** `HH:mm` */
  start: string;
  /** `HH:mm`. The same as `start` when only the pause is in this column. */
  end: string;
  title: string;
  subtitle?: string;
  /** Last line, shown when there is room for it. */
  note?: string;
  tone?: SchedulerTone;
  /** Start and end as text, above the title. */
  timeLabel?: string;
  /** `HH:mm`: a pale strip follows the event until then. */
  pauseEnd?: string;
  /** Everything about the event for screen readers, also what does not fit. */
  ariaLabel?: string;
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
  /** Minutes between two time labels and their lines. Every row by default. */
  labelMinutes?: number;
  /** Minimum column width in px before the grid scrolls horizontally. */
  columnMinWidth?: number;
  /** Line of the current time, in one column or, without a `columnKey`, in all of them. */
  now?: { columnKey?: string; time: string };
  /** `HH:mm` to start at when the current time is not on the grid. */
  scrollTo?: string;
  /** Click on an empty spot; `time` is the row start as `HH:mm`. */
  onSlotClick?: (columnKey: string, time: string) => void;
  onEventClick?: (event: SchedulerEvent) => void;
  'aria-label'?: string;
  className?: string;
}

const GUTTER = 64;
/** Below this height an event has room for one line only. */
const ONE_LINE = 40;

const tones: Record<SchedulerTone, string> = {
  primary: 'border-primary bg-primary-100',
  success: 'border-success bg-success-50',
  muted: 'border-text-secondary bg-white',
};

interface TimedEvent {
  event: SchedulerEvent;
  start: number;
  /** Where the block ends. A very short event is drawn longer, so that it can be read. */
  end: number;
}

/**
 * Time grid with one column per `columns` entry. Works for a week (columns are days)
 * and for a day (columns are employees). Scrolls in both directions inside its own box, with the
 * headings and the times always visible. Give it a height with `className` to scroll vertically.
 */
export function Scheduler({
  columns,
  events = [],
  startHour = 9,
  endHour = 21,
  slotMinutes = 30,
  slotHeight = 30,
  labelMinutes = slotMinutes,
  columnMinWidth = 112,
  now,
  scrollTo,
  onSlotClick,
  onEventClick,
  className = '',
  ...rest
}: SchedulerProps) {
  const startMin = startHour * 60;
  const endMin = endHour * 60;
  const slots = Math.max(0, Math.round((endMin - startMin) / slotMinutes));
  const height = slots * slotHeight;
  const template = `${GUTTER}px repeat(${columns.length}, minmax(${columnMinWidth}px, 1fr))`;
  const toPx = (minutes: number) => (minutes / slotMinutes) * slotHeight;
  const topOf = (minutes: number) => toPx(minutes - startMin);

  const byColumn = useMemo(() => {
    const map = new Map<string, Placed<TimedEvent>[]>();
    for (const column of columns) {
      const own = events
        .filter((event) => event.columnKey === column.key && event.start !== event.end)
        .map((event) => {
          const start = toMinutes(event.start);
          return { event, start, end: Math.max(toMinutes(event.end), start + slotMinutes) };
        });
      map.set(column.key, layoutEvents(own));
    }
    return map;
  }, [columns, events, slotMinutes]);

  const nowMin = now && toMinutes(now.time);
  const nowTop =
    nowMin !== undefined && nowMin >= startMin && nowMin < endMin ? topOf(nowMin) : undefined;

  const box = useRef<HTMLDivElement>(null);
  const target = nowTop ?? (scrollTo ? topOf(toMinutes(scrollTo)) : 0);
  const scrolled = useRef(false);
  useEffect(() => {
    if (scrolled.current || !box.current) return;
    scrolled.current = true;
    // One label above, so that the user also sees what comes right before.
    box.current.scrollTop = Math.max(0, target - (labelMinutes / slotMinutes) * slotHeight);
  }, [target, labelMinutes, slotMinutes, slotHeight]);

  const handleColumnClick = (column: SchedulerColumn, e: MouseEvent<HTMLDivElement>) => {
    if (!onSlotClick || column.disabled) return;
    const top = e.currentTarget.getBoundingClientRect().top;
    const slot = Math.min(slots - 1, Math.max(0, Math.floor((e.clientY - top) / slotHeight)));
    onSlotClick(column.key, formatMinutes(startMin + slot * slotMinutes));
  };

  /** Position of a period inside the visible hours, or `null` when it is outside of them. */
  const clip = (period: { start: string; end: string }) => {
    const start = Math.max(toMinutes(period.start), startMin);
    const end = Math.min(toMinutes(period.end), endMin);
    return end > start ? { top: topOf(start), height: toPx(end - start) } : null;
  };

  const labels = Array.from(
    { length: Math.ceil((endMin - startMin) / labelMinutes) },
    (_, i) => startMin + i * labelMinutes,
  );

  return (
    <div
      ref={box}
      role="region"
      aria-label={rest['aria-label']}
      className={`isolate overflow-auto rounded-xl border border-border bg-white ${className}`}
    >
      <div style={{ minWidth: GUTTER + columns.length * columnMinWidth }}>
        <div
          className="sticky top-0 z-30 grid border-b border-border bg-white"
          style={{ gridTemplateColumns: template }}
        >
          <div className="sticky left-0 z-10 bg-white" />
          {columns.map((column) => (
            <div
              key={column.key}
              className="flex min-w-0 flex-col items-center justify-center px-2 py-3 text-center"
            >
              {column.header}
              {column.closed && column.closedLabel ? (
                <span className="text-xs text-text-secondary">{column.closedLabel}</span>
              ) : null}
            </div>
          ))}
        </div>
        <div className="grid py-3" style={{ gridTemplateColumns: template }}>
          <div className="sticky left-0 z-20 bg-white" style={{ height }} aria-hidden="true">
            {labels.map((minutes) => (
              <div
                key={minutes}
                className={`absolute right-2 -translate-y-1/2 text-xs ${
                  minutes % 60 === 0 ? 'font-medium text-text-primary' : 'text-text-secondary'
                }`}
                style={{ top: topOf(minutes) }}
              >
                {formatMinutes(minutes)}
              </div>
            ))}
          </div>
          {columns.map((column) => {
            const shaded = column.closed ? [{ start: '00:00', end: '24:00' }] : column.shaded;
            return (
              <div
                key={column.key}
                data-testid={`scheduler-column-${column.key}`}
                onClick={(e) => handleColumnClick(column, e)}
                className={`relative mx-1 ${onSlotClick && !column.disabled ? 'cursor-pointer' : ''}`}
                style={{ height }}
              >
                {shaded?.map((period) => {
                  const style = clip(period);
                  return style ? (
                    <div
                      key={period.start}
                      data-testid="scheduler-shaded"
                      className="absolute inset-x-0 bg-surface-muted"
                      style={style}
                    />
                  ) : null;
                })}
                {labels.map((minutes) => (
                  <div
                    key={minutes}
                    className={`absolute inset-x-0 border-t ${
                      minutes % 60 === 0 ? 'border-border' : 'border-dashed border-border/60'
                    }`}
                    style={{ top: topOf(minutes) }}
                  />
                ))}
                {events.map(({ id, columnKey, end, pauseEnd }) => {
                  if (columnKey !== column.key || !pauseEnd) return null;
                  const style = clip({ start: end, end: pauseEnd });
                  return style ? (
                    <div
                      key={id}
                      data-testid="scheduler-pause"
                      className="absolute inset-x-0 rounded-md border border-dashed border-border bg-white/60"
                      style={style}
                    />
                  ) : null;
                })}
                {byColumn.get(column.key)?.map(({ item: { event, start, end }, lane, lanes }) => {
                  const eventHeight = toPx(end - start) - 2;
                  const { title, subtitle, note, timeLabel, tone = 'primary' } = event;
                  return (
                    <button
                      key={event.id}
                      type="button"
                      aria-label={event.ariaLabel}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEventClick?.(event);
                      }}
                      className={`absolute flex cursor-pointer flex-col items-start overflow-hidden rounded-md border border-l-4 px-2 text-left text-xs leading-4 text-text-primary transition-shadow duration-200 hover:shadow-md focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-primary ${tones[tone]}`}
                      style={{
                        // Drawn longer than it is, an event may not leave the grid.
                        top: Math.max(0, Math.min(topOf(start), height - eventHeight)),
                        height: eventHeight,
                        left: `${(lane / lanes) * 100}%`,
                        width: `calc(${100 / lanes}% - 2px)`,
                      }}
                    >
                      {eventHeight < ONE_LINE ? (
                        <span className="w-full truncate font-medium">
                          {timeLabel ? `${event.start} ` : null}
                          {title}
                        </span>
                      ) : (
                        <>
                          {/* Lines never shrink, so the last ones are cut off when the event is short. */}
                          {timeLabel ? (
                            <span className="w-full shrink-0 truncate">{timeLabel}</span>
                          ) : null}
                          <span className="w-full shrink-0 truncate font-medium">{title}</span>
                          {subtitle ? (
                            <span className="w-full shrink-0 truncate">{subtitle}</span>
                          ) : null}
                          {note ? (
                            <span className="w-full shrink-0 truncate text-text-secondary">{note}</span>
                          ) : null}
                        </>
                      )}
                    </button>
                  );
                })}
                {nowTop !== undefined && (now?.columnKey ?? column.key) === column.key ? (
                  <div
                    data-testid="scheduler-now"
                    className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-danger"
                    style={{ top: nowTop }}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
