import { conflict } from '../common/errors';
import type { Appointment } from '../database/entities';

/** Answers with the visits that must be moved or cancelled before the change is possible. */
export function refuseConflicts(appointments: Appointment[]): void {
  if (appointments.length) {
    throw conflict('APPOINTMENTS_IN_THE_WAY', 'Reschedule or cancel these appointments first', {
      appointments,
    });
  }
}
