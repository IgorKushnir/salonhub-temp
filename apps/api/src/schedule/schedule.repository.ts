import { Injectable } from '@nestjs/common';
import type { WeeklyHour } from '@salonhub/shared';
import { Between, type EntityManager, In, LessThan, MoreThan } from 'typeorm';
import type { Period } from '../common/types/query.types';
import { EmployeeShift, EmployeeShiftTemplate, TimeOff } from '../database/entities';

/** When employees work: weekly templates, shifts and time off. */
@Injectable()
export class ScheduleRepository {
  public findWeeklyHours(
    manager: EntityManager,
    employee_ids: string[],
  ): Promise<EmployeeShiftTemplate[]> {
    return manager.find(EmployeeShiftTemplate, {
      where: { employee_id: In(employee_ids) },
      order: { weekday: 'ASC', start: 'ASC' },
    });
  }

  public async replaceWeeklyHours(
    manager: EntityManager,
    employee_id: string,
    hours: WeeklyHour[],
  ): Promise<void> {
    await manager.delete(EmployeeShiftTemplate, { employee_id });
    if (hours.length) {
      await manager.insert(
        EmployeeShiftTemplate,
        hours.map((day) => ({ ...day, employee_id })),
      );
    }
  }

  public findShift(manager: EntityManager, id: string): Promise<EmployeeShift | null> {
    return manager.findOneBy(EmployeeShift, { id });
  }

  /** Local dates, both inclusive. */
  public findShifts(
    manager: EntityManager,
    employee_id: string,
    from: string,
    to: string,
  ): Promise<EmployeeShift[]> {
    return manager.findBy(EmployeeShift, { employee_id, date: Between(from, to) });
  }

  public async createShifts(
    manager: EntityManager,
    shifts: Partial<EmployeeShift>[],
  ): Promise<void> {
    if (shifts.length) await manager.insert(EmployeeShift, shifts);
  }

  public async updateShift(
    manager: EntityManager,
    id: string,
    values: Partial<EmployeeShift>,
  ): Promise<void> {
    await manager.update(EmployeeShift, id, values);
  }

  public async removeShifts(manager: EntityManager, ids: string[]): Promise<void> {
    if (ids.length) await manager.delete(EmployeeShift, ids);
  }

  public findTimeOff(
    manager: EntityManager,
    employee_id: string,
    { start, end }: Period,
  ): Promise<TimeOff[]> {
    return manager.findBy(TimeOff, {
      employee_id,
      starts_at: LessThan(end),
      ends_at: MoreThan(start),
    });
  }

  public createTimeOff(
    manager: EntityManager,
    values: { employee_id: string; starts_at: string; ends_at: string },
  ): Promise<TimeOff> {
    return manager.save(manager.create(TimeOff, values));
  }
}
