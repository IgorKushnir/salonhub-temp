import { Injectable } from '@nestjs/common';
import {
  addDays,
  localTimeToInstant,
  type Statistics,
  STATISTICS_REVENUE_STATUS,
  STATISTICS_TOP,
  STATISTICS_VISIT_STATUSES,
  statisticsPeriod,
  type StatisticsQuery,
} from '@salonhub/shared';
import { DataSource, In, IsNull } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import { notFound } from '../common/errors';
import { Appointment, Business, Employee, Procedure } from '../database/entities';
import { assertCanManage } from '../employee/permissions';

/** The counted visits of one local day, employee and procedure. */
interface Row {
  day: string;
  employee_id: string;
  procedure_id: string;
  visits: number;
  revenue: number;
}

interface Totals {
  revenue: number;
  visits: number;
}

const total = (rows: Row[]): Totals =>
  rows.reduce(
    (sum, row) => ({ revenue: sum.revenue + row.revenue, visits: sum.visits + row.visits }),
    { revenue: 0, visits: 0 },
  );

function totalsBy(rows: Row[], key: 'employee_id' | 'procedure_id'): Map<string, Totals> {
  const groups = new Map<string, Row[]>();
  for (const row of rows) groups.set(row[key], [...(groups.get(row[key]) ?? []), row]);
  return new Map([...groups].map(([id, group]) => [id, total(group)]));
}

const byName = (a: string, b: string) => a.localeCompare(b, 'uk');
const fullName = ({ first_name, last_name }: Employee) => `${first_name} ${last_name ?? ''}`;

/** What a business earned and how busy it was, counted from its visits. */
@Injectable()
export class StatisticsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
  ) {}

  async get(
    user_id: string,
    business_id: string,
    { view, date, employee_id }: StatisticsQuery,
  ): Promise<Statistics> {
    assertCanManage(await this.access.actor(user_id, business_id));
    const { manager } = this.dataSource;
    const { timezone, currency } = await manager.findOneByOrFail(Business, { id: business_id });
    if (
      employee_id &&
      !(await manager.existsBy(Employee, { id: employee_id, business_id, deleted_at: IsNull() }))
    ) {
      throw notFound('Employee');
    }
    const period = statisticsPeriod(view, date);
    const rows = await this.rows(business_id, timezone, employee_id, {
      from: period.previous_from,
      to: period.to,
    });
    const current = rows.filter((row) => row.day >= period.from);
    const { revenue, visits } = total(current);
    const previous = total(rows.filter((row) => row.day < period.from));
    return {
      from: period.from,
      to: period.to,
      currency,
      revenue,
      visits,
      previous_revenue: previous.revenue,
      previous_visits: previous.visits,
      points: period.parts.map((start, i) => {
        const end = period.parts[i + 1];
        const inPart = current.filter((row) => row.day >= start && (!end || row.day < end));
        return { date: start, ...total(inPart) };
      }),
      procedures: await this.procedures(current),
      employees: await this.employees(current),
    };
  }

  /** Everything is counted from one read, so that the totals and the lists always agree. */
  private async rows(
    business_id: string,
    timezone: string,
    employee_id: string | undefined,
    { from, to }: { from: string; to: string },
  ): Promise<Row[]> {
    const query = this.dataSource.manager
      .createQueryBuilder(Appointment, 'appointment')
      .select(
        `to_char(appointment.starts_at AT TIME ZONE :timezone, 'YYYY-MM-DD')`,
        'day',
      )
      .addSelect('appointment.employee_id', 'employee_id')
      .addSelect('appointment.procedure_id', 'procedure_id')
      .addSelect('count(*)', 'visits')
      .addSelect(
        'coalesce(sum(appointment.price) FILTER (WHERE appointment.status = :earned), 0)',
        'revenue',
      )
      .where('appointment.business_id = :business_id', { business_id })
      .andWhere('appointment.status IN (:...statuses)', { statuses: STATISTICS_VISIT_STATUSES })
      // Instants, so that the index on the business and the start is used.
      .andWhere('appointment.starts_at >= :start AND appointment.starts_at < :end', {
        start: localTimeToInstant(from, '00:00', timezone),
        end: localTimeToInstant(addDays(to, 1), '00:00', timezone),
      })
      .setParameters({ timezone, earned: STATISTICS_REVENUE_STATUS })
      .groupBy('day')
      .addGroupBy('appointment.employee_id')
      .addGroupBy('appointment.procedure_id');
    if (employee_id) query.andWhere('appointment.employee_id = :employee_id', { employee_id });
    // Counts and sums arrive as strings.
    const rows = await query.getRawMany<Record<keyof Row, string>>();
    return rows.map((row) => ({
      ...row,
      visits: Number(row.visits),
      revenue: Number(row.revenue),
    }));
  }

  /** Deleted procedures are listed too: their visits are history. */
  private async procedures(rows: Row[]): Promise<Statistics['procedures']> {
    const totals = totalsBy(rows, 'procedure_id');
    const found = await this.dataSource.manager.findBy(Procedure, { id: In([...totals.keys()]) });
    return found
      .map(({ id, name }) => ({ id, name, visits: totals.get(id)!.visits }))
      .sort((a, b) => b.visits - a.visits || byName(a.name, b.name) || byName(a.id, b.id))
      .slice(0, STATISTICS_TOP);
  }

  /** Deleted employees are listed too. */
  private async employees(rows: Row[]): Promise<Statistics['employees']> {
    const totals = totalsBy(rows, 'employee_id');
    const found = await this.dataSource.manager.findBy(Employee, { id: In([...totals.keys()]) });
    return found
      .map((employee) => ({ employee, ...totals.get(employee.id)! }))
      .sort(
        (a, b) =>
          b.revenue - a.revenue ||
          b.visits - a.visits ||
          byName(fullName(a.employee), fullName(b.employee)) ||
          byName(a.employee.id, b.employee.id),
      )
      .slice(0, STATISTICS_TOP)
      .map(({ employee: { id, first_name, last_name }, revenue, visits }) => ({
        id,
        first_name,
        last_name,
        revenue,
        visits,
      }));
  }
}
