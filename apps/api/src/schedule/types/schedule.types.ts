import type { Business } from '../../database/entities';

export interface ShiftTimes {
  date: string;
  start: string;
  end: string;
}

export interface StoredShift extends ShiftTimes {
  id: string;
  is_manual: boolean;
}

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
