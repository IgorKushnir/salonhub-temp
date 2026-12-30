import { Injectable } from '@nestjs/common';
import { addDays, type FreeDay, freeDays, localTimeToInstant } from '@salonhub/shared';
import type { EntityManager } from 'typeorm';
import { AppointmentRepository } from '../appointment/appointment.repository';
import { BusinessWorkingHourRepository } from '../business/business-working-hour.repository';
import { ScheduleRepository } from './schedule.repository';
import type { FreeTimesInput } from './types/schedule.types';

/** The one place that decides which times clients can book, for showing them and for booking. */
@Injectable()
export class AvailabilityService {
  constructor(
    private readonly scheduleRepository: ScheduleRepository,
    private readonly appointmentRepository: AppointmentRepository,
    private readonly businessWorkingHourRepository: BusinessWorkingHourRepository,
  ) {}

  public async freeTimes(
    manager: EntityManager,
    { business, employee_id, procedure, from, to, now }: FreeTimesInput,
  ): Promise<FreeDay[]> {
    const { timezone, booking_min_lead_minutes, booking_max_horizon_days } = business;
    const start = localTimeToInstant(from, '00:00', timezone);
    // A visit takes at most 24 hours and so does its pause, so those of the last date may reach
    // two more days, where other visits stand in the way.
    const end = localTimeToInstant(addDays(to, 3), '00:00', timezone);
    const weekly_hours = await this.scheduleRepository.findWeeklyHours(manager, [employee_id]);
    const working_hours = await this.businessWorkingHourRepository.findOfBusiness(
      manager,
      business.id,
    );
    const time_off = await this.scheduleRepository.findTimeOff(manager, employee_id, {
      start,
      end,
    });
    const appointments = await this.appointmentRepository.findBusy(manager, employee_id, {
      start,
      end,
    });
    return freeDays({
      from,
      to,
      timezone,
      weekly_hours,
      working_hours,
      time_off,
      appointments,
      duration_min: procedure.duration_min,
      buffer_after_min: procedure.buffer_after_min,
      booking_min_lead_minutes,
      booking_max_horizon_days,
      now,
    });
  }
}
