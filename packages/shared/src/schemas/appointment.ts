import { z } from 'zod';
import { ClientSchema } from './client';
import {
  CurrencySchema,
  DateTimeSchema,
  MoneySchema,
  PaginationSchema,
  textSchema,
  UuidSchema,
} from './common';
import { BufferSchema, DurationSchema } from './procedure';
import { refineInstants } from './schedule';

export const APPOINTMENT_STATUSES = ['SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'] as const;
export const AppointmentStatusSchema = z.enum(APPOINTMENT_STATUSES);
export type AppointmentStatus = z.infer<typeof AppointmentStatusSchema>;

export const APPOINTMENT_SOURCES = ['ONLINE', 'MANUAL'] as const;
export const AppointmentSourceSchema = z.enum(APPOINTMENT_SOURCES);
export type AppointmentSource = z.infer<typeof AppointmentSourceSchema>;

const CommentSchema = textSchema(1000);

const appointment = z.object({
  id: UuidSchema,
  business_id: UuidSchema,
  employee_id: UuidSchema,
  client_id: UuidSchema,
  procedure_id: UuidSchema,
  starts_at: DateTimeSchema,
  ends_at: DateTimeSchema,
  /** The employee is busy until then. */
  buffer_end_at: DateTimeSchema,
  /** Snapshot taken at booking: later procedure changes do not alter it. 0 when free. */
  price: MoneySchema,
  currency: CurrencySchema,
  duration_min: DurationSchema,
  buffer_after_min: BufferSchema,
  status: AppointmentStatusSchema,
  source: AppointmentSourceSchema,
  comment: CommentSchema.nullable(),
  created_by: UuidSchema,
  created_at: DateTimeSchema,
});

function refineTimes(
  times: { starts_at: string; ends_at: string; buffer_end_at: string },
  ctx: z.RefinementCtx,
) {
  refineInstants(times, ctx);
  if (Date.parse(times.buffer_end_at) < Date.parse(times.ends_at)) {
    ctx.addIssue({
      code: 'custom',
      path: ['buffer_end_at'],
      message: 'Must not be before ends_at',
    });
  }
}

export const AppointmentSchema = appointment.superRefine(refineTimes);
export type Appointment = z.infer<typeof AppointmentSchema>;

/** What the client sees of their own booking: no CRM record, so no business notes. */
export const ClientAppointmentSchema = appointment
  .omit({ client_id: true, created_by: true, buffer_end_at: true, buffer_after_min: true })
  .superRefine(refineInstants);
export type ClientAppointment = z.infer<typeof ClientAppointmentSchema>;

/** Staff view of a client with their history. */
export const ClientDetailsSchema = ClientSchema.extend({
  appointments: z.array(AppointmentSchema),
});
export type ClientDetails = z.infer<typeof ClientDetailsSchema>;

/** End, buffer and price are always computed by the server. */
const booking = {
  business_id: UuidSchema,
  employee_id: UuidSchema,
  procedure_id: UuidSchema,
  starts_at: DateTimeSchema,
  comment: CommentSchema.optional(),
};

/** Booked by a signed-in client; the CRM record is found or created from their account. */
export const CreateOnlineAppointmentSchema = z.strictObject(booking);
export type CreateOnlineAppointmentInput = z.input<typeof CreateOnlineAppointmentSchema>;

/** Added by staff for an existing client; may ignore the lead time and horizon. */
export const CreateManualAppointmentSchema = z.strictObject({ ...booking, client_id: UuidSchema });
export type CreateManualAppointmentInput = z.input<typeof CreateManualAppointmentSchema>;

export const RescheduleAppointmentSchema = z.strictObject({ starts_at: DateTimeSchema });
export type RescheduleAppointmentInput = z.input<typeof RescheduleAppointmentSchema>;

export const UpdateAppointmentStatusSchema = z.strictObject({
  status: AppointmentStatusSchema.exclude(['SCHEDULED']),
});
export type UpdateAppointmentStatusInput = z.input<typeof UpdateAppointmentStatusSchema>;

export const AppointmentQuerySchema = PaginationSchema.extend({
  employee_id: UuidSchema.optional(),
  client_id: UuidSchema.optional(),
  status: AppointmentStatusSchema.optional(),
  from: DateTimeSchema.optional(),
  to: DateTimeSchema.optional(),
});
export type AppointmentQuery = z.infer<typeof AppointmentQuerySchema>;
