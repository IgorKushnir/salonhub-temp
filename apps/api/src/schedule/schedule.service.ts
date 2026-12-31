import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { AppointmentRepository } from '../appointment/appointment.repository';
import { BusinessRepository } from '../business/business.repository';
import { notFound } from '../common/errors';
import { EmployeeShift, TimeOff } from '../database/entities';
import { EmployeeRepository } from '../employee/employee.repository';
import { refuseConflicts } from './conflicts';
import type { CreateTimeOffDto, GenerateShiftsDto, UpdateShiftDto } from './dto/schedule.dto';
import { ScheduleRepository } from './schedule.repository';
import { appointmentsLosingShift, planShifts } from './shift-planner';

@Injectable()
export class ScheduleService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly scheduleRepository: ScheduleRepository,
    private readonly employeeRepository: EmployeeRepository,
    private readonly appointmentRepository: AppointmentRepository,
    private readonly businessRepository: BusinessRepository,
  ) {}

  /** Generates shifts from the weekly template. Returns how many were created. */
  public generateShifts({ employee_id, from, to }: GenerateShiftsDto): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockEmployee(manager, employee_id);
      const templates = await this.scheduleRepository.findWeeklyHours(manager, [employee_id]);
      const existing = await this.scheduleRepository.findShifts(manager, employee_id, from, to);
      const plan = planShifts(templates, existing, from, to);
      if (plan.remove.length) {
        const kept = existing.filter((shift) => !plan.remove.includes(shift));
        await this.assertNoConflicts(manager, employee_id, existing, [...kept, ...plan.create]);
        await this.scheduleRepository.removeShifts(
          manager,
          plan.remove.map((shift) => shift.id),
        );
      }
      await this.scheduleRepository.createShifts(
        manager,
        plan.create.map((shift) => ({ ...shift, employee_id, is_manual: false })),
      );
      return plan.create.length;
    });
  }

  /** Changes a shift by hand, which also protects it from being regenerated. */
  public updateShift(id: string, { start, end }: UpdateShiftDto): Promise<void> {
    return this.changeShift(id, async (manager, shift) => {
      await this.scheduleRepository.updateShift(manager, id, { start, end, is_manual: true });
      return { ...shift, start, end };
    });
  }

  public removeShift(id: string): Promise<void> {
    return this.changeShift(id, async (manager) => {
      await this.scheduleRepository.removeShifts(manager, [id]);
      return null;
    });
  }

  public addTimeOff(dto: CreateTimeOffDto): Promise<TimeOff> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockEmployee(manager, dto.employee_id);
      refuseConflicts(
        await this.appointmentRepository.findScheduledDuring(manager, dto.employee_id, {
          start: new Date(dto.starts_at),
          end: new Date(dto.ends_at),
        }),
      );
      return this.scheduleRepository.createTimeOff(manager, dto);
    });
  }

  private changeShift(
    id: string,
    change: (manager: EntityManager, shift: EmployeeShift) => Promise<EmployeeShift | null>,
  ): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const shift = await this.scheduleRepository.findShift(manager, id);
      if (!shift) throw notFound('Shift');
      await this.lockEmployee(manager, shift.employee_id);
      const changed = await change(manager, shift);
      // A failure rolls the change back.
      await this.assertNoConflicts(manager, shift.employee_id, [shift], changed ? [changed] : []);
    });
  }

  /** Serializes schedule changes of one employee. */
  private async lockEmployee(manager: EntityManager, id: string): Promise<void> {
    if (!(await this.employeeRepository.lockById(manager, id))) throw notFound('Employee');
  }

  private async assertNoConflicts(
    manager: EntityManager,
    employee_id: string,
    before: EmployeeShift[],
    after: { date: string; start: string; end: string }[],
  ): Promise<void> {
    const { timezone } = await this.businessRepository.getByEmployee(manager, employee_id);
    const appointments = await this.appointmentRepository.findScheduled(manager, employee_id);
    refuseConflicts(appointmentsLosingShift(before, after, appointments, timezone));
  }
}
