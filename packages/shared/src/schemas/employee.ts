import { z } from 'zod';
import {
  DateSchema,
  DateTimeSchema,
  EmailSchema,
  emptyAsNull,
  MoneySchema,
  PhoneSchema,
  textSchema,
  uniqueIdsSchema,
  UuidSchema,
} from './common';
import { WorkingHourInputSchema } from './business';
import { FormPhoneSchema } from './identity';
import { DurationSchema } from './procedure';
import { SetWeeklyHoursSchema, WeeklyHourSchema } from './schedule';

export const EMPLOYEE_ROLES = ['OWNER', 'MANAGER', 'EMPLOYEE'] as const;
export const EmployeeRoleSchema = z.enum(EMPLOYEE_ROLES);
export type EmployeeRole = z.infer<typeof EmployeeRoleSchema>;

const required = {
  first_name: textSchema(80),
  last_name: textSchema(80),
  role: EmployeeRoleSchema,
  bookable: z.boolean(),
};
const optional = {
  position: textSchema(120),
  phone: PhoneSchema,
  email: EmailSchema,
  start_date: DateSchema,
};
const nullable = {
  position: optional.position.nullable(),
  phone: optional.phone.nullable(),
  email: optional.email.nullable(),
  start_date: optional.start_date.nullable(),
};
/** The owner role comes only with the business itself. */
const AssignableRoleSchema = EmployeeRoleSchema.exclude(['OWNER']);

export const EmployeeSchema = z.object({
  id: UuidSchema,
  business_id: UuidSchema,
  /** Set when an invite is accepted. */
  user_id: UuidSchema.nullable(),
  /** An inactive employee has no access and cannot be booked. */
  is_active: z.boolean(),
  ...required,
  ...nullable,
});
export type Employee = z.infer<typeof EmployeeSchema>;

/** The business comes from the address. The `OWNER` record is created with it, never added later. */
export const CreateEmployeeSchema = z.strictObject({
  ...required,
  role: AssignableRoleSchema.default('EMPLOYEE'),
  bookable: required.bookable.default(true),
  position: optional.position.optional(),
  phone: optional.phone.optional(),
  email: optional.email.optional(),
  start_date: optional.start_date.optional(),
  procedure_ids: uniqueIdsSchema.optional(),
  weekly_hours: SetWeeklyHoursSchema.optional(),
});
export type CreateEmployeeInput = z.input<typeof CreateEmployeeSchema>;
export type CreateEmployeeOutput = z.output<typeof CreateEmployeeSchema>;

/** The two sets replace the previous ones as a whole. */
export const UpdateEmployeeSchema = z
  .strictObject({
    ...required,
    ...nullable,
    role: AssignableRoleSchema,
    is_active: z.boolean(),
    procedure_ids: uniqueIdsSchema,
    weekly_hours: SetWeeklyHoursSchema,
  })
  .partial();
export type UpdateEmployeeInput = z.input<typeof UpdateEmployeeSchema>;
export type UpdateEmployeeOutput = z.output<typeof UpdateEmployeeSchema>;

/** The employee pages: empty texts mean "not set", and a closed day is simply not sent. */
export const EmployeeFormSchema = z
  .strictObject({
    ...required,
    position: emptyAsNull(optional.position),
    phone: emptyAsNull(FormPhoneSchema),
    email: emptyAsNull(optional.email),
    start_date: nullable.start_date,
    is_active: z.boolean(),
    procedure_ids: uniqueIdsSchema,
    days: z.array(WorkingHourInputSchema),
  })
  .transform(({ days, ...form }) => ({
    ...form,
    weekly_hours: days.flatMap(({ weekday, opens_at, closes_at, is_closed }) =>
      is_closed || !opens_at || !closes_at ? [] : [{ weekday, start: opens_at, end: closes_at }],
    ),
  }));
export type EmployeeFormInput = z.input<typeof EmployeeFormSchema>;
export type EmployeeFormOutput = z.output<typeof EmployeeFormSchema>;

/**
 * Stands for the last name of an owner whose account has none, because an employee needs one. The
 * owner can correct it; public pages leave it out.
 */
export const UNKNOWN_LAST_NAME = '-';

/** What clients see of a bookable employee. */
export const PublicEmployeeSchema = EmployeeSchema.pick({
  id: true,
  first_name: true,
  last_name: true,
  position: true,
}).extend({ avatar: UuidSchema.nullable() });
export type PublicEmployee = z.infer<typeof PublicEmployeeSchema>;

export const INVITE_STATUSES = ['PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED'] as const;
export const InviteStatusSchema = z.enum(INVITE_STATUSES);
export type InviteStatus = z.infer<typeof InviteStatusSchema>;

export const EmployeeInviteSchema = z.object({
  id: UuidSchema,
  employee_id: UuidSchema,
  email: EmailSchema,
  status: InviteStatusSchema,
  expires_at: DateTimeSchema,
  created_at: DateTimeSchema,
});
export type EmployeeInvite = z.infer<typeof EmployeeInviteSchema>;

export const InviteTokenSchema = z.string().min(32).max(512);

/** The only answer that contains the token: it cannot be shown again. */
export const CreatedInviteSchema = EmployeeInviteSchema.extend({ token: InviteTokenSchema });
export type CreatedInvite = z.infer<typeof CreatedInviteSchema>;

/** Sent to look at an invite and to accept it. */
export const InviteTokenInputSchema = z.strictObject({ token: InviteTokenSchema });
export type InviteTokenInput = z.input<typeof InviteTokenInputSchema>;

/** What a person with the link sees before joining. */
export const InvitePreviewSchema = z.object({
  business_name: textSchema(120),
  role: EmployeeRoleSchema,
  /** The invited email, for a new account. */
  email: EmailSchema,
});
export type InvitePreview = z.infer<typeof InvitePreviewSchema>;

export const AcceptedInviteSchema = z.object({ business_id: UuidSchema });
export type AcceptedInvite = z.infer<typeof AcceptedInviteSchema>;

/** What the staff of a business see. `invite` is the newest one, only for owners and managers. */
export const StaffEmployeeSchema = EmployeeSchema.extend({
  procedure_ids: z.array(UuidSchema),
  weekly_hours: z.array(WeeklyHourSchema),
  invite: EmployeeInviteSchema.nullable(),
});
export type StaffEmployee = z.infer<typeof StaffEmployeeSchema>;

/** `null` means "use the procedure's own value". */
export const EmployeeProcedureSchema = z.object({
  employee_id: UuidSchema,
  procedure_id: UuidSchema,
  price: MoneySchema.positive().nullable(),
  duration_min: DurationSchema.nullable(),
});
export type EmployeeProcedure = z.infer<typeof EmployeeProcedureSchema>;

export const AssignProcedureSchema = z.strictObject({
  employee_id: UuidSchema,
  procedure_id: UuidSchema,
  price: MoneySchema.positive().optional(),
  duration_min: DurationSchema.optional(),
});
export type AssignProcedureInput = z.input<typeof AssignProcedureSchema>;
