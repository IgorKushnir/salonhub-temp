import { Injectable } from '@nestjs/common';
import {
  type AppointmentSort,
  type ClientDetails,
  STATISTICS_REVENUE_STATUS,
  STATISTICS_VISIT_STATUSES,
} from '@salonhub/shared';
import {
  type EntityManager,
  type FindOptionsWhere,
  In,
  LessThan,
  LessThanOrEqual,
  MoreThan,
  Not,
} from 'typeorm';
import { CLIENT_NAME_ORDER } from '../client/client.repository';
import type { PageParams, Period } from '../common/types/query.types';
import { Appointment } from '../database/entities';
import type { DailyTotals, VisibleVisits, VisitPageQuery } from './types/appointment.types';

/** Equal values are ordered by date and id, so that pages never repeat or skip a visit. */
const SORTS: Record<AppointmentSort, [column: string, direction: 'ASC' | 'DESC']> = {
  'date-desc': ['appointment.starts_at', 'DESC'],
  'date-asc': ['appointment.starts_at', 'ASC'],
  'client-asc': [CLIENT_NAME_ORDER, 'ASC'],
  'client-desc': [CLIENT_NAME_ORDER, 'DESC'],
  'price-asc': ['appointment.price', 'ASC'],
  'price-desc': ['appointment.price', 'DESC'],
};
/** A visit takes at most 24 hours, and so does the pause after it. */
const LONGEST_VISIT_MS = 48 * 60 * 60_000;
const UPCOMING = `appointment.status = 'SCHEDULED' AND appointment.starts_at > :now`;

@Injectable()
export class AppointmentRepository {
  public findById(manager: EntityManager, id: string): Promise<Appointment | null> {
    return manager.findOneBy(Appointment, { id });
  }

  public getById(manager: EntityManager, id: string): Promise<Appointment> {
    return manager.findOneByOrFail(Appointment, { id });
  }

  /** With the names that the staff see. */
  public findVisible(
    manager: EntityManager,
    visible: VisibleVisits,
    id: string,
  ): Promise<Appointment | null> {
    return this.withNames(manager, visible).andWhere({ id }).getOne();
  }

  public findVisiblePage(
    manager: EntityManager,
    visible: VisibleVisits,
    {
      employee_id,
      procedure_id,
      client_id,
      status,
      scope,
      from,
      to,
      sort,
      page,
      page_size,
    }: VisitPageQuery,
    now: Date,
  ): Promise<[Appointment[], number]> {
    const found = this.withNames(manager, visible);
    if (employee_id) found.andWhere({ employee_id: In(employee_id) });
    if (procedure_id) found.andWhere({ procedure_id: In(procedure_id) });
    if (client_id) found.andWhere({ client_id });
    if (status) found.andWhere({ status });
    if (from) found.andWhere('appointment.starts_at >= :from', { from });
    if (to) found.andWhere('appointment.starts_at < :to', { to });
    if (scope) found.andWhere(scope === 'upcoming' ? UPCOMING : `NOT (${UPCOMING})`, { now });
    return found
      .orderBy(...SORTS[sort])
      .addOrderBy('appointment.starts_at', sort === 'date-asc' ? 'ASC' : 'DESC')
      .addOrderBy('appointment.id')
      .limit(page_size)
      .offset((page - 1) * page_size)
      .getManyAndCount();
  }

  /** All that touch the period, with their pauses, except cancelled ones. */
  public findCalendar(
    manager: EntityManager,
    visible: VisibleVisits,
    { start, end }: Period,
    employee_id?: string,
  ): Promise<Appointment[]> {
    const found = this.withNames(manager, visible)
      .andWhere(`appointment.status <> 'CANCELLED'`)
      .andWhere('appointment.starts_at < :end AND appointment.buffer_end_at > :start', {
        start,
        end,
      })
      // Changes nothing in the result, but lets the index on the start limit the rows.
      .andWhere('appointment.starts_at > :earliest', {
        earliest: new Date(start.getTime() - LONGEST_VISIT_MS),
      });
    if (employee_id) found.andWhere({ employee_id });
    return found.orderBy('appointment.starts_at').addOrderBy('appointment.id').getMany();
  }

  /** The same for one employee, without names. */
  public findBusy(
    manager: EntityManager,
    employee_id: string,
    { start, end }: Period,
  ): Promise<Appointment[]> {
    return manager.find(Appointment, {
      where: {
        employee_id,
        status: Not('CANCELLED' as const),
        starts_at: LessThan(end),
        buffer_end_at: MoreThan(start),
      },
      order: { starts_at: 'ASC' },
    });
  }

  /** Scheduled visits that touch the period, without their pauses. */
  public findScheduledDuring(
    manager: EntityManager,
    employee_id: string,
    { start, end }: Period,
  ): Promise<Appointment[]> {
    return manager.find(Appointment, {
      where: {
        employee_id,
        status: 'SCHEDULED',
        starts_at: LessThan(end),
        ends_at: MoreThan(start),
      },
      order: { starts_at: 'ASC' },
    });
  }

  public findScheduled(manager: EntityManager, employee_id: string): Promise<Appointment[]> {
    return manager.find(Appointment, {
      where: { employee_id, status: 'SCHEDULED' },
      order: { starts_at: 'ASC' },
    });
  }

  /** Scheduled visits that have not started. */
  public findUpcoming(
    manager: EntityManager,
    owner: { client_id: string } | { employee_id: string },
    now: Date,
  ): Promise<Appointment[]> {
    return manager.find(Appointment, {
      where: { ...owner, status: 'SCHEDULED', starts_at: MoreThan(now) },
      order: { starts_at: 'ASC' },
    });
  }

  /** Booked online by the account, with the business, the employee and the procedure. */
  public findPageOfBooker(
    manager: EntityManager,
    user_id: string,
    { period, page, page_size }: PageParams & { period: 'upcoming' | 'past' },
    now: Date,
  ): Promise<[Appointment[], number]> {
    const own = { created_by: user_id, source: 'ONLINE' } as const;
    const upcoming = period === 'upcoming';
    const where: FindOptionsWhere<Appointment> | FindOptionsWhere<Appointment>[] = upcoming
      ? { ...own, status: 'SCHEDULED', ends_at: MoreThan(now) }
      : [
          { ...own, status: Not('SCHEDULED') },
          { ...own, status: 'SCHEDULED', ends_at: LessThanOrEqual(now) },
        ];
    return manager.findAndCount(Appointment, {
      where,
      relations: { business: true, employee: true, procedure: true },
      order: { starts_at: upcoming ? 'ASC' : 'DESC', id: 'ASC' },
      take: page_size,
      skip: (page - 1) * page_size,
    });
  }

  /** An equal scheduled visit, which a repeated request must not book again. */
  public findScheduledTwin(
    manager: EntityManager,
    visit: Pick<
      Appointment,
      'business_id' | 'client_id' | 'employee_id' | 'procedure_id' | 'starts_at'
    >,
  ): Promise<Appointment | null> {
    return manager.findOneBy(Appointment, { ...visit, status: 'SCHEDULED' });
  }

  public countUpcomingOnline(
    manager: EntityManager,
    { business_id, client_id }: Pick<Appointment, 'business_id' | 'client_id'>,
    now: Date,
  ): Promise<number> {
    return manager.countBy(Appointment, {
      business_id,
      client_id,
      status: 'SCHEDULED',
      source: 'ONLINE',
      starts_at: MoreThan(now),
    });
  }

  public existsFor(
    manager: EntityManager,
    owner:
      | { business_id: string }
      | { employee_id: string }
      | { procedure_id: string }
      | { client_id: string }
      | { created_by: string },
  ): Promise<boolean> {
    return manager.existsBy(Appointment, owner);
  }

  /** The latest visit of each client that is not cancelled. */
  public findLatestOfClients(
    manager: EntityManager,
    client_ids: string[],
  ): Promise<Pick<Appointment, 'client_id' | 'starts_at' | 'ends_at'>[]> {
    return manager.query(
      `SELECT DISTINCT ON (client_id) client_id, starts_at, ends_at FROM appointments
       WHERE client_id = ANY($1) AND status <> 'CANCELLED'
       ORDER BY client_id, starts_at DESC`,
      [client_ids],
    );
  }

  public async countOfClient(
    manager: EntityManager,
    client_id: string,
    now: Date,
  ): Promise<ClientDetails['visits']> {
    const [visits] = await manager.query<ClientDetails['visits'][]>(
      `SELECT
         (count(*) FILTER (WHERE status = 'SCHEDULED' AND starts_at > $2))::int AS upcoming,
         (count(*) FILTER (WHERE status = 'COMPLETED'))::int AS completed,
         (count(*) FILTER (WHERE status = 'CANCELLED'))::int AS cancelled,
         (count(*) FILTER (WHERE status = 'NO_SHOW'))::int AS no_show,
         count(*)::int AS total
       FROM appointments WHERE client_id = $1`,
      [client_id, now],
    );
    return visits!;
  }

  /** Counts from one read, so that totals and lists made of the rows always agree. */
  public async findDailyTotals(
    manager: EntityManager,
    business_id: string,
    { start, end, timezone, employee_id }: Period & { timezone: string; employee_id?: string },
  ): Promise<DailyTotals[]> {
    const query = manager
      .createQueryBuilder(Appointment, 'appointment')
      .select(`to_char(appointment.starts_at AT TIME ZONE :timezone, 'YYYY-MM-DD')`, 'day')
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
      .andWhere('appointment.starts_at >= :start AND appointment.starts_at < :end', { start, end })
      .setParameters({ timezone, earned: STATISTICS_REVENUE_STATUS })
      .groupBy('day')
      .addGroupBy('appointment.employee_id')
      .addGroupBy('appointment.procedure_id');
    if (employee_id) query.andWhere('appointment.employee_id = :employee_id', { employee_id });
    // Counts and sums arrive as strings.
    const rows = await query.getRawMany<Record<keyof DailyTotals, string>>();
    return rows.map((row) => ({
      ...row,
      visits: Number(row.visits),
      revenue: Number(row.revenue),
    }));
  }

  /** Notifications may still refer to the visit. */
  public lockVisible(
    manager: EntityManager,
    visible: VisibleVisits,
    id: string,
  ): Promise<Appointment | null> {
    return manager.findOne(Appointment, {
      where: { ...visible, id },
      lock: { mode: 'for_no_key_update' },
    });
  }

  public lockUpcomingOfBusiness(
    manager: EntityManager,
    business_id: string,
    now: Date,
  ): Promise<Appointment[]> {
    return manager.find(Appointment, {
      where: { business_id, status: 'SCHEDULED', starts_at: MoreThan(now) },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });
  }

  public create(manager: EntityManager, values: Partial<Appointment>): Promise<Appointment> {
    return manager.save(manager.create(Appointment, values));
  }

  public async update(
    manager: EntityManager,
    id: string,
    values: Partial<Appointment>,
  ): Promise<void> {
    await manager.update(Appointment, id, values);
  }

  private withNames(manager: EntityManager, visible: VisibleVisits) {
    return (
      manager
        .createQueryBuilder(Appointment, 'appointment')
        .innerJoinAndSelect('appointment.client', 'client')
        .innerJoinAndSelect('appointment.employee', 'employee')
        .innerJoinAndSelect('appointment.procedure', 'procedure')
        // A guest who booked online has no account.
        .leftJoinAndSelect('appointment.creator', 'creator')
        .where(visible)
    );
  }
}
