'use client';

import {
  type AppointmentStatus,
  formatMinutes,
  instantToLocal,
  type OwnedBusinessDetails,
  type StaffAppointment,
  type StaffEmployee,
  subtractIntervals,
  visibleHours,
  type VisitPart,
  workingPeriods,
} from '@salonhub/shared';
import {
  Scheduler,
  type SchedulerColumn,
  type SchedulerEvent,
  type SchedulerTone,
} from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { VisitStart } from '@/components/Visits';
import { isPerforming } from '@/lib/calendar-address';
import { useDateText } from '@/lib/date-text';
import { fullName, useVisitText } from '@/lib/visit-text';

/** The same colors as in the list of visits. */
const TONES: Record<AppointmentStatus, SchedulerTone> = {
  SCHEDULED: 'success',
  COMPLETED: 'primary',
  NO_SHOW: 'muted',
  CANCELLED: 'muted',
};
const DAY = { start: 0, end: 24 * 60 };

export interface VisitGridProps {
  business: OwnedBusinessDetails;
  employees: StaffEmployee[];
  /** Has a column in any case. In the week view it is their week. */
  always?: StaffEmployee;
  /** Nobody else has a column. */
  only: boolean;
  parts: VisitPart<StaffAppointment>[];
  /** The seven dates of the week view. */
  week?: string[];
  /** The date of the day view. */
  date: string;
  /** Local to the business. */
  now: { date: string; time: string };
  onVisit: (visit: StaffAppointment) => void;
  onFree: (start: VisitStart) => void;
  onEmployee: (id: string) => void;
  onDay: (date: string) => void;
}

/** Who a column is about. A deleted employee is known only from their visits. */
type Person = Pick<StaffEmployee, 'id' | 'first_name' | 'last_name' | 'weekly_hours'> & {
  is_active: boolean;
  is_deleted?: boolean;
};

export function VisitGrid({
  business,
  employees,
  always,
  only,
  parts,
  week,
  date,
  now,
  onVisit,
  onFree,
  onEmployee,
  onDay,
}: VisitGridProps) {
  const t = useTranslations('calendar');
  const tEmployees = useTranslations('employees');
  const tAppointments = useTranslations('appointments');
  const text = useVisitText(business);
  const dateText = useDateText();

  const people = (): Person[] => {
    if (only) return always ? [always] : [];
    const busy = new Map(parts.map(({ visit }) => [visit.employee_id, visit.employee]));
    const listed = employees.filter(
      (employee) => employee === always || isPerforming(employee) || busy.has(employee.id),
    );
    const deleted = [...busy.values()]
      .filter(({ id }) => !employees.some((employee) => employee.id === id))
      .map((employee) => ({
        ...employee,
        weekly_hours: [],
        is_active: false,
        is_deleted: true,
      }));
    return [...listed, ...deleted] as Person[];
  };

  /** One column for each date or person, with everything needed to start a visit there. */
  const cells = week
    ? week.map((day) => ({ key: day, date: day, person: always! as Person }))
    : people().map((person) => ({ key: person.id, date, person }));
  const columns = cells.map((cell) => {
    const { key, person } = cell;
    const periods = workingPeriods(cell.date, person.weekly_hours, business.working_hours);
    const column: SchedulerColumn = {
      key,
      header: week ? (
        <HeadingButton
          label={dateText.day(cell.date)}
          current={cell.date === now.date}
          onClick={() => onDay(cell.date)}
        >
          <span className="block text-xs">{dateText.weekday(cell.date)}</span>
          <span className="block text-base">{Number(cell.date.slice(8))}</span>
        </HeadingButton>
      ) : (
        <>
          {person.is_deleted ? (
            <span className="text-sm font-semibold break-words">{fullName(person)}</span>
          ) : (
            <HeadingButton
              label={t('open_week', { name: fullName(person) })}
              onClick={() => onEmployee(person.id)}
            >
              <span className="text-sm break-words">{fullName(person)}</span>
            </HeadingButton>
          )}
          {person.is_active ? null : (
            <span className="text-xs text-text-secondary">{tEmployees('inactive')}</span>
          )}
        </>
      ),
      closed: periods?.length === 0,
      closedLabel: t('day_off'),
      disabled: !person.is_active,
      shaded: periods?.length
        ? subtractIntervals([DAY], periods).map(({ start, end }) => ({
            start: formatMinutes(start),
            end: formatMinutes(end),
          }))
        : undefined,
    };
    return { ...cell, column, periods: periods ?? [] };
  });

  const events = new Map<string, { visit: StaffAppointment; event: SchedulerEvent }>();
  for (const part of parts) {
    const { visit, is_pause } = part;
    const id = `${visit.id}:${part.date}`;
    const known = events.get(id);
    if (is_pause && known) {
      known.event.pauseEnd = formatMinutes(part.end);
      continue;
    }
    const time = (instant: string) => instantToLocal(instant, business.timezone).time;
    const client = text.client(visit.client);
    const status = tAppointments(`status.${visit.status}`);
    events.set(id, {
      visit,
      event: {
        id,
        columnKey: week ? part.date : visit.employee_id,
        start: formatMinutes(part.start),
        // Only the pause reaches this date.
        end: formatMinutes(is_pause ? part.start : part.end),
        ...(is_pause && { pauseEnd: formatMinutes(part.end) }),
        title: visit.procedure.name,
        subtitle: client,
        note: status,
        tone: TONES[visit.status],
        timeLabel: `${time(visit.starts_at)} – ${time(visit.ends_at)}`,
        ariaLabel: [
          text.range(visit),
          visit.procedure.name,
          client,
          fullName(visit.employee),
          status,
        ].join(', '),
      },
    });
  }

  const periods = columns.flatMap((column) => column.periods);
  const hours = visibleHours(periods, parts);
  const hasToday = week ? week.includes(now.date) : date === now.date;

  return (
    <Scheduler
      aria-label={t('title')}
      className="max-h-[75dvh]"
      columns={columns.map(({ column }) => column)}
      events={[...events.values()].map(({ event }) => event)}
      startHour={hours.start}
      endHour={hours.end}
      slotMinutes={15}
      slotHeight={24}
      labelMinutes={30}
      columnMinWidth={140}
      now={hasToday ? { time: now.time, columnKey: week ? now.date : undefined } : undefined}
      scrollTo={
        periods.length ? formatMinutes(Math.min(...periods.map(({ start }) => start))) : undefined
      }
      onEventClick={({ id }) => onVisit(events.get(id)!.visit)}
      onSlotClick={(key, time) => {
        const cell = cells.find((one) => one.key === key)!;
        onFree({ employee_id: cell.person.id, date: cell.date, time });
      }}
    />
  );
}

function HeadingButton({
  label,
  current = false,
  onClick,
  children,
}: {
  label: string;
  current?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={current ? 'date' : undefined}
      onClick={onClick}
      className={`max-w-full cursor-pointer rounded-lg px-3 py-1 font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-primary ${
        current
          ? 'bg-primary text-white hover:bg-primary-700'
          : 'text-text-primary hover:bg-primary-50'
      }`}
    >
      {children}
    </button>
  );
}
