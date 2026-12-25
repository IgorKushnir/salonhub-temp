import type { AppointmentStatus } from '../schemas/appointment';
import type { Currency } from '../schemas/common';
import { effectiveProcedure } from './procedure';

/** Only `SCHEDULED` can change, and a visit has an outcome only once it has started. */
export function canTransitionAppointmentStatus(
  appointment: { status: AppointmentStatus; starts_at: Date },
  to: AppointmentStatus,
  now: Date,
): boolean {
  if (appointment.status !== 'SCHEDULED' || to === 'SCHEDULED') return false;
  return to === 'CANCELLED' || now >= appointment.starts_at;
}

/** Times and price copied onto an appointment at booking. */
export function snapshotAppointment(
  starts_at: Date,
  procedure: { price: number | null; duration_min: number; buffer_after_min: number },
  override: { price: number | null; duration_min: number | null } | null,
  currency: Currency,
) {
  const { price, duration_min, buffer_after_min } = effectiveProcedure(procedure, override);
  const ends_at = new Date(starts_at.getTime() + duration_min * 60_000);
  return {
    starts_at,
    ends_at,
    buffer_end_at: new Date(ends_at.getTime() + buffer_after_min * 60_000),
    price: price ?? 0,
    currency,
    duration_min,
    buffer_after_min,
  };
}
