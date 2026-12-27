'use client';

import { htmlLang } from '@salonhub/internationalization';
import {
  addDays,
  instantToLocal,
  type OwnedBusinessDetails,
  placeVisits,
  type StaffEmployee,
  weekDays,
} from '@salonhub/shared';
import {
  Button,
  CalendarToolbar,
  Notice,
  Select,
  Panel,
  Calendar as MonthCalendar,
} from '@salonhub/shared/components';
import { useCalendarQuery, useEmployeesQuery, useMeQuery } from '@salonhub/shared/queries';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { PageAside } from '@/components/PageSlots';
import { useEffect } from 'react';
import { BusinessSection } from '@/components/BusinessSection';
import { LoadFailed } from '@/components/LoadFailed';
import { QueryLoader } from '@/components/QueryLoader';
import { useVisits } from '@/components/Visits';
import { Link } from '@/i18n/navigation';
import {
  CALENDAR_VIEWS,
  type CalendarAddress,
  defaultEmployee,
  isPerforming,
  readCalendar,
  writeCalendar,
} from '@/lib/calendar-address';
import { useDateText } from '@/lib/date-text';
import { useNow } from '@/lib/use-now';
import { fullName } from '@/lib/visit-text';
import { VisitGrid } from './VisitGrid';

export function VisitCalendar({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business">
      {(business) => <Loaded key={business.id} business={business} />}
    </BusinessSection>
  );
}

function Loaded({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business');
  const employees = useEmployeesQuery(business.id);
  const me = useMeQuery();
  return (
    <QueryLoader queries={[employees, me]} notFound={t('not_found')}>
      {(staff, { id }) => (
        <Calendar
          business={business}
          employees={staff}
          user_id={id}
          onUnknownEmployee={employees.refetch}
        />
      )}
    </QueryLoader>
  );
}

interface CalendarProps {
  business: OwnedBusinessDetails;
  employees: StaffEmployee[];
  user_id: string;
  /** A visit names somebody who is not in the list: deleted, or added since it was loaded. */
  onUnknownEmployee: () => unknown;
}

const ALL = 'ALL';

function Calendar({ business, employees, user_id, onUnknownEmployee }: CalendarProps) {
  const t = useTranslations('calendar');
  const tFields = useTranslations('fields');
  const tEmployees = useTranslations('employees');
  const tAppointments = useTranslations('appointments');
  const tProcedures = useTranslations('procedures');
  const locale = useLocale();
  const dateText = useDateText();
  const visits = useVisits(business);
  const now = useNow();
  const { timezone } = business;
  const { date: today, time } = instantToLocal(now, timezone);
  const manages = business.my_role !== 'EMPLOYEE';
  const single = employees.length === 1 ? employees[0] : undefined;

  const scope = { today, employees: manages && !single ? employees : [] };
  const address = readCalendar(useSearchParams(), scope);
  const { view, date } = address;
  // What the address says is replaced when it means nothing, without a step in the history.
  const clean = writeCalendar(address, scope);
  useEffect(() => {
    if (window.location.search !== clean) {
      window.history.replaceState(null, '', `${window.location.pathname}${clean}`);
    }
  }, [clean]);
  const go = (next: Partial<CalendarAddress>) => {
    const search = writeCalendar({ ...address, ...next }, scope);
    if (search === clean) return;
    window.history.pushState(null, '', `${window.location.pathname}${search}`);
  };

  const week = view === 'week';
  const chosen = employees.find(({ id }) => id === address.employee_id);
  /** The only person on the page. Without one the day view shows everybody. */
  const person = manages
    ? (chosen ?? (week ? defaultEmployee(employees) : undefined))
    : employees.find((employee) => employee.user_id === user_id);
  const dates = week ? weekDays(date) : [date];
  const query = useCalendarQuery(business.id, {
    from: dates[0]!,
    to: dates.at(-1)!,
    ...(person && { employee_id: person.id }),
  });
  const unknown = [...new Set(query.data?.map((visit) => visit.employee_id))]
    .filter((employee_id) => !employees.some(({ id }) => id === employee_id))
    .sort()
    .join();
  // Once for the same people, because those who were deleted stay unknown.
  useEffect(() => {
    if (unknown) void onUnknownEmployee();
  }, [unknown, onUnknownEmployee]);
  const parts = query.data && placeVisits(query.data, dates, timezone);
  const nobody =
    (!person && (week || !manages)) ||
    (!week && !chosen && !parts?.length && !employees.some(isPerforming));

  const move = (days: number) => go({ date: addDays(date, week ? days * 7 : days) });
  const create = () =>
    visits.create(undefined, {
      employee_id: (person ?? single)?.id,
      date: week && dates.includes(today) ? today : dates[0],
    });

  return (
    <>
      <PageAside>
        <div className="border-b border-border pt-2 pb-4 max-lg:hidden">
          <MonthCalendar
            value={date}
            onChange={(next) => go({ date: next })}
            today={today}
            locale={htmlLang[locale]}
            prevLabel={tFields('previous_month')}
            nextLabel={tFields('next_month')}
          />
        </div>
      </PageAside>
      <Panel>
        <CalendarToolbar
          title={week ? dateText.range(dates[0]!, dates[6]!) : dateText.day(date)}
          prevLabel={t(week ? 'previous_week' : 'previous_day')}
          nextLabel={t(week ? 'next_week' : 'next_day')}
          todayLabel={t('today')}
          onPrev={() => move(-1)}
          onNext={() => move(1)}
          onToday={() => go({ date: today })}
          views={CALENDAR_VIEWS.map((value) => ({ value, label: t(value) }))}
          view={view}
          viewsLabel={t('view')}
          onViewChange={(next) => go({ view: next })}
          datePicker={{
            value: date,
            onChange: (next) => go({ date: next }),
            today,
            locale: htmlLang[locale],
            prevLabel: tFields('previous_month'),
            nextLabel: tFields('next_month'),
          }}
        >
          {scope.employees.length ? (
            <Select
              searchable
              aria-label={t('employee')}
              className="w-60 max-w-full"
              options={[
                ...(week ? [] : [{ value: ALL, label: t('all_employees') }]),
                ...employees.map((employee) => ({
                  value: employee.id,
                  label: fullName(employee),
                  description: employee.is_active
                    ? (employee.position ?? undefined)
                    : tEmployees('inactive'),
                })),
              ]}
              value={person?.id ?? ALL}
              onChange={(id) => go({ employee_id: id === ALL ? null : id })}
              searchPlaceholder={tAppointments('search_employee')}
              emptyLabel={tProcedures('nothing_found')}
            />
          ) : null}
          <Button onClick={create}>{t('create')}</Button>
        </CalendarToolbar>
      </Panel>
      {visits.element}
      {parts && (query.isError || query.isPaused) ? (
        <Notice tone="error">{t('outdated')}</Notice>
      ) : null}
      {!parts && query.isError ? (
        <LoadFailed text={t('load_failed')} onRetry={() => void query.refetch()} />
      ) : null}
      {!parts && !query.isError ? (
        <p role="status" className="m-0 py-16 text-center text-text-secondary">
          {t('loading')}
        </p>
      ) : null}
      {parts && nobody ? <Nobody business_id={business.id} manages={manages} /> : null}
      {parts && !nobody ? (
        <VisitGrid
          business={business}
          employees={employees}
          always={person ?? single}
          only={Boolean(person)}
          parts={parts}
          week={week ? dates : undefined}
          date={date}
          now={{ date: today, time }}
          onVisit={visits.open}
          onFree={(start) => visits.create(undefined, start)}
          onEmployee={(employee_id) => go({ view: 'week', employee_id })}
          onDay={(day) => go({ view: 'day', date: day, employee_id: person?.id ?? null })}
        />
      ) : null}
    </>
  );
}

/** Nobody has a column on this day. */
function Nobody({ business_id, manages }: { business_id: string; manages: boolean }) {
  const t = useTranslations('calendar');
  const params = { business_id };
  return (
    <div className="flex flex-col items-center gap-4">
      <Notice>{t('nobody')}</Notice>
      {manages ? (
        <>
          <Link href={{ pathname: '/businesses/[business_id]/procedures', params }}>
            {t('to_procedures')}
          </Link>
          <Link href={{ pathname: '/businesses/[business_id]/employees', params }}>
            {t('to_employees')}
          </Link>
        </>
      ) : null}
    </div>
  );
}
