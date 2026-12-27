import { z } from 'zod';
import { isCompletePhone } from '../utils/mask';
import { ClientNameSchema, ClientSchema } from './client';
import {
  CurrencySchema,
  DateSchema,
  DateTimeSchema,
  emptyAsNull,
  MoneySchema,
  PaginationSchema,
  PhoneSchema,
  textSchema,
  uniqueIdsSchema,
  UuidSchema,
} from './common';
import { BufferSchema, DurationSchema } from './procedure';
import { refineDays, refineInstants } from './schedule';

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
  /** `null` only for a visit that a guest booked online. */
  created_by: UuidSchema.nullable(),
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

const PersonSchema = z.object({
  first_name: z.string(),
  last_name: z.string().nullable(),
});

/**
 * What the staff see. The names come with the visit, because the lists of the staff, procedures and
 * clients leave out deleted records.
 */
export const StaffAppointmentSchema = appointment
  .extend({
    client: PersonSchema.extend({
      id: UuidSchema,
      phone: PhoneSchema.nullable(),
      /** The record was anonymized, so the pages show a translated text instead of the name. */
      is_deleted: z.boolean(),
    }),
    employee: PersonSchema.extend({ id: UuidSchema }),
    procedure: z.object({ id: UuidSchema, name: z.string() }),
    /** Who created the visit; `null` when a guest booked it. */
    creator: PersonSchema.extend({ is_deleted: z.boolean() }).nullable(),
  })
  .superRefine(refineTimes);
export type StaffAppointment = z.infer<typeof StaffAppointmentSchema>;

/**
 * What the client sees of their own booking: no CRM record, so no business notes, and no comment,
 * because it is for the team.
 */
export const ClientAppointmentSchema = appointment
  .omit({
    client_id: true,
    created_by: true,
    buffer_end_at: true,
    buffer_after_min: true,
    comment: true,
  })
  .superRefine(refineInstants);
export type ClientAppointment = z.infer<typeof ClientAppointmentSchema>;

const CountSchema = z.int().min(0);

/** Staff view of one client. The visits themselves are a list of their own. */
export const ClientDetailsSchema = ClientSchema.extend({
  /** A visit that has started without a result counts only in `total`. */
  visits: z.object({
    upcoming: CountSchema,
    completed: CountSchema,
    cancelled: CountSchema,
    no_show: CountSchema,
    total: CountSchema,
  }),
});
export type ClientDetails = z.infer<typeof ClientDetailsSchema>;

/** End, buffer and price are always computed by the server. */
const booking = {
  employee_id: UuidSchema,
  procedure_id: UuidSchema,
  starts_at: DateTimeSchema,
};

/** Booked by a signed-in client; the CRM record is found or created from their account. */
export const CreateOnlineAppointmentSchema = z.strictObject({
  business_id: UuidSchema,
  ...booking,
});
export type CreateOnlineAppointmentInput = z.input<typeof CreateOnlineAppointmentSchema>;

/** A client typed into the visit form. A known phone selects the client who has it. */
export const NewVisitClientSchema = z.strictObject({
  first_name: ClientNameSchema,
  last_name: ClientNameSchema.optional(),
  phone: PhoneSchema.optional(),
});
export type NewVisitClient = z.infer<typeof NewVisitClientSchema>;

const client = { client_id: UuidSchema.optional(), new_client: NewVisitClientSchema.optional() };

/** Added by staff; may ignore the lead time, the horizon and the business hours. */
export const CreateManualAppointmentSchema = z
  .strictObject({ ...booking, ...client, comment: CommentSchema.optional() })
  .refine(({ client_id, new_client }) => Boolean(client_id) !== Boolean(new_client), {
    path: ['client_id'],
    message: 'Send either client_id or new_client',
  });
export type CreateManualAppointmentInput = z.input<typeof CreateManualAppointmentSchema>;
export type CreateManualAppointmentOutput = z.output<typeof CreateManualAppointmentSchema>;

/** Values equal to the stored ones count as unchanged. */
export const UpdateAppointmentSchema = z
  .strictObject({ ...booking, ...client, comment: CommentSchema.nullable() })
  .partial()
  .refine(({ client_id, new_client }) => !(client_id && new_client), {
    path: ['client_id'],
    message: 'Send either client_id or new_client',
  });
export type UpdateAppointmentInput = z.input<typeof UpdateAppointmentSchema>;
export type UpdateAppointmentOutput = z.output<typeof UpdateAppointmentSchema>;

/** The visit dialog: an empty `client_id` means that the client is typed in. */
export const VisitFormSchema = z
  .strictObject({
    client_id: z.union([z.literal(''), UuidSchema]),
    first_name: z.string().trim().max(80),
    last_name: emptyAsNull(ClientNameSchema),
    phone: z.string(),
    employee_id: UuidSchema,
    procedure_id: UuidSchema,
    starts_at: DateTimeSchema,
    comment: emptyAsNull(CommentSchema),
  })
  // Also when other fields have errors, so that the form shows all of them at once.
  .refine(({ client_id, first_name }) => client_id || first_name?.trim(), {
    path: ['first_name'],
    when: () => true,
  })
  .refine(({ client_id, phone }) => client_id || !phone || isCompletePhone(phone), {
    path: ['phone'],
    when: () => true,
  })
  .transform(({ client_id, first_name, last_name, phone, ...visit }) => ({
    ...visit,
    ...(client_id
      ? { client_id }
      : {
          new_client: {
            first_name,
            last_name: last_name ?? undefined,
            phone: phone || undefined,
          },
        }),
  }));
export type VisitFormInput = z.input<typeof VisitFormSchema>;
export type VisitFormOutput = z.output<typeof VisitFormSchema>;

export const UpdateAppointmentStatusSchema = z.strictObject({
  status: AppointmentStatusSchema.exclude(['SCHEDULED']),
});
export type UpdateAppointmentStatusInput = z.input<typeof UpdateAppointmentStatusSchema>;

export const APPOINTMENT_SORTS = [
  'date-desc',
  'date-asc',
  'client-asc',
  'client-desc',
  'price-asc',
  'price-desc',
] as const;
export const AppointmentSortSchema = z.enum(APPOINTMENT_SORTS);
export type AppointmentSort = z.infer<typeof AppointmentSortSchema>;

/** `upcoming`: scheduled and not started. `past`: everything else. */
export const AppointmentScopeSchema = z.enum(['upcoming', 'past']);
export type AppointmentScope = z.infer<typeof AppointmentScopeSchema>;

/** One value or several: a query string repeats the key for each. */
const IdsSchema = z.union([UuidSchema.transform((id) => [id]), uniqueIdsSchema]);

export const AppointmentQuerySchema = PaginationSchema.extend({
  employee_id: IdsSchema.optional(),
  procedure_id: IdsSchema.optional(),
  client_id: UuidSchema.optional(),
  status: AppointmentStatusSchema.optional(),
  scope: AppointmentScopeSchema.optional(),
  /** Inclusive start of the visit. */
  from: DateTimeSchema.optional(),
  /** Exclusive start of the visit. */
  to: DateTimeSchema.optional(),
  sort: AppointmentSortSchema.default('date-desc'),
});
export type AppointmentQueryInput = z.input<typeof AppointmentQuerySchema>;
export type AppointmentQuery = z.infer<typeof AppointmentQuerySchema>;

export const MAX_CALENDAR_DAYS = 7;
/** Years far away are refused, because dates next to them could not be written as `YYYY-MM-DD`. */
export const CalendarDateSchema = DateSchema.refine(
  (date) => date >= '1900-01-01' && date <= '2999-12-31',
  'Must be between 1900 and 2999',
);

/** Local dates of the business, both inclusive. */
export const CalendarQuerySchema = z
  .strictObject({
    from: CalendarDateSchema,
    to: CalendarDateSchema,
    employee_id: UuidSchema.optional(),
  })
  .superRefine(refineDays(MAX_CALENDAR_DAYS));
export type CalendarQueryInput = z.input<typeof CalendarQuerySchema>;
export type CalendarQuery = z.infer<typeof CalendarQuerySchema>;

/** When an employee is busy, with the pause after the visit and without any data about clients. */
export const BusyTimeSchema = z.object({
  appointment_id: UuidSchema,
  starts_at: DateTimeSchema,
  buffer_end_at: DateTimeSchema,
});
export type BusyTime = z.infer<typeof BusyTimeSchema>;

export const BusyTimesQuerySchema = z.strictObject({ date: DateSchema });
export type BusyTimesQuery = z.infer<typeof BusyTimesQuerySchema>;
