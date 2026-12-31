import { Injectable } from '@nestjs/common';
import {
  addDays,
  localTimeToInstant,
  type Statistics,
  STATISTICS_TOP,
  statisticsPeriod,
  type StatisticsQuery,
} from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { AppointmentRepository } from '../appointment/appointment.repository';
import type { DailyTotals } from '../appointment/types/appointment.types';
import { BusinessAccessService } from '../business/business-access.service';
import { BusinessRepository } from '../business/business.repository';
import { notFound } from '../common/errors';
import { Employee } from '../database/entities';
import { EmployeeRepository } from '../employee/employee.repository';
import { assertCanManage } from '../employee/permissions';
import { ProcedureRepository } from '../procedure/procedure.repository';
import type { Totals } from './types/statistics.types';

const total = (rows: DailyTotals[]): Totals =>
  rows.reduce(
    (sum, row) => ({ revenue: sum.revenue + row.revenue, visits: sum.visits + row.visits }),
    { revenue: 0, visits: 0 },
  );

function totalsBy(rows: DailyTotals[], key: 'employee_id' | 'procedure_id'): Map<string, Totals> {
  const groups = new Map<string, DailyTotals[]>();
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
    private readonly appointmentRepository: AppointmentRepository,
    private readonly businessRepository: BusinessRepository,
    private readonly employeeRepository: EmployeeRepository,
    private readonly procedureRepository: ProcedureRepository,
  ) {}

  public async get(
    user_id: string,
    business_id: string,
    { view, date, employee_id }: StatisticsQuery,
  ): Promise<Statistics> {
    assertCanManage(await this.access.actor(user_id, business_id));
    const { manager } = this.dataSource;
    const { timezone, currency } = await this.businessRepository.getById(manager, business_id);
    if (
      employee_id &&
      !(await this.employeeRepository.existsInBusiness(manager, business_id, employee_id))
    ) {
      throw notFound('Employee');
    }
    const period = statisticsPeriod(view, date);
    const rows = await this.appointmentRepository.findDailyTotals(manager, business_id, {
      start: localTimeToInstant(period.previous_from, '00:00', timezone),
      end: localTimeToInstant(addDays(period.to, 1), '00:00', timezone),
      timezone,
      employee_id,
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

  /** Deleted procedures are listed too: their visits are history. */
  private async procedures(rows: DailyTotals[]): Promise<Statistics['procedures']> {
    const totals = totalsBy(rows, 'procedure_id');
    const found = await this.procedureRepository.findByIds(this.dataSource.manager, [
      ...totals.keys(),
    ]);
    return found
      .map(({ id, name }) => ({ id, name, visits: totals.get(id)!.visits }))
      .sort((a, b) => b.visits - a.visits || byName(a.name, b.name) || byName(a.id, b.id))
      .slice(0, STATISTICS_TOP);
  }

  /** Deleted employees are listed too. */
  private async employees(rows: DailyTotals[]): Promise<Statistics['employees']> {
    const totals = totalsBy(rows, 'employee_id');
    const found = await this.employeeRepository.findByIds(this.dataSource.manager, [
      ...totals.keys(),
    ]);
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
