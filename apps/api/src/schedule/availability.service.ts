import { Injectable } from '@nestjs/common';
import { addDays, type FreeDay, freeDays, localTimeToInstant } from '@salonhub/shared';
import { type EntityManager, LessThan, MoreThan, Not } from 'typeorm';
import {
  Appointment,
  type Business,
  BusinessWorkingHour,
  EmployeeShiftTemplate,
  TimeOff,
} from '../database/entities';

export interface FreeTimesInput {
  business: Pick<
    Business,
    'id' | 'timezone' | 'booking_min_lead_minutes' | 'booking_max_horizon_days'
  >;
  employee_id: string;
  /** With the values of this employee. */
  procedure: { duration_min: number; buffer_after_min: number };
  /** Local dates, both inclusive. */
  from: string;
  to: string;
  now: Date;
}

/** The one place that decides which times clients can book, for showing them and for booking. */
@Injectable()
export class AvailabilityService {
  async freeTimes(
    manager: EntityManager,
    { business, employee_id, procedure, from, to, now }: FreeTimesInput,
  ): Promise<FreeDay[]> {
    const { timezone, booking_min_lead_minutes, booking_max_horizon_days } = business;
    const start = localTimeToInstant(from, '00:00', timezone);
    // A visit takes at most 24 hours and so does its pause, so those of the last date may reach
    // two more days, where other visits stand in the way.
    const end = localTimeToInstant(addDays(to, 3), '00:00', timezone);
    const weekly_hours = await manager.findBy(EmployeeShiftTemplate, { employee_id });
    const working_hours = await manager.findBy(BusinessWorkingHour, { business_id: business.id });
    const time_off = await manager.findBy(TimeOff, {
      employee_id,
      starts_at: LessThan(end),
      ends_at: MoreThan(start),
    });
    const appointments = await manager.findBy(Appointment, {
      employee_id,
      status: Not('CANCELLED' as const),
      starts_at: LessThan(end),
      buffer_end_at: MoreThan(start),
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
