'use client';

import { htmlLang } from '@salonhub/internationalization';
import {
  addDays,
  addMonths,
  formatMoney,
  fromMinorUnits,
  instantToLocal,
  type OwnedBusinessDetails,
  percentChange,
  type StaffEmployee,
  statisticsPeriod,
  STATISTICS_VIEWS,
} from '@salonhub/shared';
import {
  BarList,
  CalendarToolbar,
  LeaderList,
  LineChart,
  Notice,
  Panel,
  Select,
  StatCard,
  ToggleSwitch,
} from '@salonhub/shared/components';
import { useEmployeesQuery, useStatisticsQuery } from '@salonhub/shared/queries';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { BusinessSection } from '@/components/BusinessSection';
import { LoadFailed } from '@/components/LoadFailed';
import { QueryLoader } from '@/components/QueryLoader';
import { useDateText } from '@/lib/date-text';
import {
  readStatistics,
  STATISTICS_CHARTS,
  type StatisticsAddress,
  writeStatistics,
} from '@/lib/statistics-address';
import { useNow } from '@/lib/use-now';
import { fullName } from '@/lib/visit-text';

export function Statistics({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business" managersOnly>
      {(business) => <Loaded key={business.id} business={business} />}
    </BusinessSection>
  );
}

function Loaded({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business');
  const employees = useEmployeesQuery(business.id);
  return (
    <QueryLoader queries={[employees]} notFound={t('not_found')}>
      {(staff) => (
        <Numbers
          business={business}
          employees={staff}
          onRetryStaff={() => void employees.refetch()}
        />
      )}
    </QueryLoader>
  );
}

interface NumbersProps {
  business: OwnedBusinessDetails;
  employees: StaffEmployee[];
  /** The chosen person may be gone from the staff. */
  onRetryStaff: () => void;
}

const ALL = 'ALL';

function Numbers({ business, employees, onRetryStaff }: NumbersProps) {
  const t = useTranslations('statistics');
  const tFields = useTranslations('fields');
  const tAppointments = useTranslations('appointments');
  const tProcedures = useTranslations('procedures');
  const locale = useLocale();
  const dateText = useDateText();
  const { date: today } = instantToLocal(useNow(), business.timezone);

  const scope = { today, employees: employees.length > 1 ? employees : [] };
  const address = readStatistics(useSearchParams(), scope);
  const { view, date, employee_id, chart } = address;
  // What the address says is replaced when it means nothing, without a step in the history.
  const clean = writeStatistics(address, scope);
  useEffect(() => {
    if (window.location.search !== clean) {
      window.history.replaceState(null, '', `${window.location.pathname}${clean}`);
    }
  }, [clean]);
  const go = (next: Partial<StatisticsAddress>) => {
    const search = writeStatistics({ ...address, ...next }, scope);
    if (search === clean) return;
    window.history.pushState(null, '', `${window.location.pathname}${search}`);
  };

  const period = statisticsPeriod(view, date);
  const week = view === 'week';
  // The period of today is addressed by today, so that the other view opens around it too.
  const move = (steps: number) => {
    const next = week ? addDays(period.from, steps * 7) : addMonths(period.from, steps);
    go({ date: statisticsPeriod(view, today).from === next ? today : next });
  };
  const query = useStatisticsQuery(business.id, {
    view,
    // The first day, so that every date of a period shares one request.
    date: period.from,
    ...(employee_id && { employee_id }),
  });
  // Offline, the numbers of the period shown before would stay under the new title.
  const data = query.isPaused && query.isPlaceholderData ? undefined : query.data;

  return (
    <>
      <Panel>
        <CalendarToolbar
          title={week ? dateText.range(period.from, period.to) : dateText.month(period.from)}
          prevLabel={t(week ? 'previous_week' : 'previous_month')}
          nextLabel={t(week ? 'next_week' : 'next_month')}
          todayLabel={t('today')}
          onPrev={() => move(-1)}
          onNext={() => move(1)}
          onToday={() => go({ date: today })}
          views={STATISTICS_VIEWS.map((value) => ({ value, label: t(value) }))}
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
                { value: ALL, label: t('all_employees') },
                ...employees.map((employee) => ({
                  value: employee.id,
                  label: fullName(employee),
                  description: employee.position ?? undefined,
                })),
              ]}
              value={employee_id ?? ALL}
              onChange={(id) => go({ employee_id: id === ALL ? null : id })}
              searchPlaceholder={tAppointments('search_employee')}
              emptyLabel={tProcedures('nothing_found')}
            />
          ) : null}
        </CalendarToolbar>
      </Panel>

      {data && (query.isError || query.isPaused) ? (
        <Notice tone="error">{t('outdated')}</Notice>
      ) : null}
      {!data && query.isError ? (
        <LoadFailed
          text={t('load_failed')}
          onRetry={() => {
            onRetryStaff();
            void query.refetch();
          }}
        />
      ) : null}
      {!data && !query.isError ? (
        <p role="status" className="m-0 py-16 text-center text-text-secondary">
          {t('loading')}
        </p>
      ) : null}
      {data ? (
        <div
          aria-busy={query.isPlaceholderData}
          className={`flex flex-col gap-4 transition-opacity duration-200 ${query.isPlaceholderData ? 'opacity-60' : ''}`}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard
              label={t('revenue')}
              value={formatMoney(data.revenue, data.currency)}
              change={percentChange(data.revenue, data.previous_revenue)}
              changeLabel={t(week ? 'compared_week' : 'compared_month')}
              note={t('revenue_note')}
            />
            <StatCard
              label={t('visits')}
              value={String(data.visits)}
              change={percentChange(data.visits, data.previous_visits)}
              changeLabel={t(week ? 'compared_week' : 'compared_month')}
            />
          </div>
          <Panel
            title={t('trend')}
            actions={
              <ToggleSwitch
                variant="pills"
                aria-label={t('chart')}
                options={STATISTICS_CHARTS.map((value) => ({ value, label: t(value) }))}
                value={chart}
                onChange={(next) => go({ chart: next })}
              />
            }
          >
            <LineChart
              aria-label={
                chart === 'revenue'
                  ? t('revenue_chart', { currency: data.currency })
                  : t('visits_chart')
              }
              integer
              data={data.points.map((point) => ({
                label: dateText.short(point.date),
                value: chart === 'revenue' ? fromMinorUnits(point.revenue) : point.visits,
              }))}
            />
          </Panel>
          <div className={`grid items-start gap-4 ${employee_id ? '' : 'lg:grid-cols-2'}`}>
            <Panel title={t('procedures')}>
              <BarList
                items={data.procedures.map(({ id, name, visits }) => ({
                  key: id,
                  label: name,
                  value: visits,
                }))}
                emptyLabel={t('no_visits')}
              />
            </Panel>
            {employee_id ? null : (
              <Panel title={t('top_employees')}>
                <LeaderList
                  items={data.employees.map((employee) => ({
                    key: employee.id,
                    name: fullName(employee),
                    detail: t('visits_count', { count: employee.visits }),
                    value: formatMoney(employee.revenue, data.currency),
                  }))}
                  emptyLabel={t('no_visits')}
                />
              </Panel>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
