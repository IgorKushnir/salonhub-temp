import { Injectable } from '@nestjs/common';
import { Between, DataSource, type EntityManager, LessThan, MoreThan } from 'typeorm';
import { conflict, notFound } from '../common/errors';
import {
  Appointment,
  Business,
  Employee,
  EmployeeShift,
  EmployeeShiftTemplate,
  TimeOff,
} from '../database/entities';
import type { CreateTimeOffDto, GenerateShiftsDto, UpdateShiftDto } from './dto/schedule.dto';
import { appointmentsLosingShift, planShifts } from './shift-planner';

function refuseConflicts(appointments: Appointment[]): void {
  if (appointments.length) {
    throw conflict('APPOINTMENTS_IN_THE_WAY', 'Reschedule or cancel these appointments first', {
      appointments,
    });
  }
}

@Injectable()
export class ScheduleService {
  constructor(private readonly dataSource: DataSource) {}

  /** Generates shifts from the weekly template. Returns how many were created. */
  generateShifts({ employee_id, from, to }: GenerateShiftsDto): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockEmployee(manager, employee_id);
      const templates = await manager.findBy(EmployeeShiftTemplate, { employee_id });
      const existing = await manager.findBy(EmployeeShift, {
        employee_id,
        date: Between(from, to),
      });
      const plan = planShifts(templates, existing, from, to);
      if (plan.remove.length) {
        const kept = existing.filter((shift) => !plan.remove.includes(shift));
        await this.assertNoConflicts(manager, employee_id, existing, [...kept, ...plan.create]);
        await manager.delete(
          EmployeeShift,
          plan.remove.map((shift) => shift.id),
        );
      }
      if (plan.create.length) {
        await manager.insert(
          EmployeeShift,
          plan.create.map((shift) => ({ ...shift, employee_id, is_manual: false })),
        );
      }
      return plan.create.length;
    });
  }

  /** Changes a shift by hand, which also protects it from being regenerated. */
  updateShift(id: string, { start, end }: UpdateShiftDto): Promise<void> {
    return this.changeShift(id, async (manager, shift) => {
      await manager.update(EmployeeShift, id, { start, end, is_manual: true });
      return { ...shift, start, end };
    });
  }

  removeShift(id: string): Promise<void> {
    return this.changeShift(id, async (manager) => {
      await manager.delete(EmployeeShift, id);
      return null;
    });
  }

  addTimeOff(dto: CreateTimeOffDto): Promise<TimeOff> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockEmployee(manager, dto.employee_id);
      refuseConflicts(
        await manager.find(Appointment, {
          where: {
            employee_id: dto.employee_id,
            status: 'SCHEDULED',
            starts_at: LessThan(new Date(dto.ends_at)),
            ends_at: MoreThan(new Date(dto.starts_at)),
          },
          order: { starts_at: 'ASC' },
        }),
      );
      return manager.save(manager.create(TimeOff, dto));
    });
  }

  private changeShift(
    id: string,
    change: (manager: EntityManager, shift: EmployeeShift) => Promise<EmployeeShift | null>,
  ): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const shift = await manager.findOneBy(EmployeeShift, { id });
      if (!shift) throw notFound('Shift');
      await this.lockEmployee(manager, shift.employee_id);
      const changed = await change(manager, shift);
      // A failure rolls the change back.
      await this.assertNoConflicts(manager, shift.employee_id, [shift], changed ? [changed] : []);
    });
  }

  /** Serializes schedule changes of one employee. */
  private async lockEmployee(manager: EntityManager, id: string): Promise<void> {
    const employee = await manager.findOne(Employee, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!employee) throw notFound('Employee');
  }

  private async assertNoConflicts(
    manager: EntityManager,
    employee_id: string,
    before: EmployeeShift[],
    after: { date: string; start: string; end: string }[],
  ): Promise<void> {
    const { timezone } = await manager
      .createQueryBuilder(Business, 'business')
      .innerJoin(Employee, 'employee', 'employee.business_id = business.id')
      .where('employee.id = :employee_id', { employee_id })
      .getOneOrFail();
    const appointments = await manager.find(Appointment, {
      where: { employee_id, status: 'SCHEDULED' },
      order: { starts_at: 'ASC' },
    });
    refuseConflicts(appointmentsLosingShift(before, after, appointments, timezone));
  }
}
