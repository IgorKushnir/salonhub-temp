import { z } from 'zod';
import {
  DateSchema,
  DateTimeSchema,
  EmailSchema,
  MoneySchema,
  PhoneSchema,
  textSchema,
  UuidSchema,
} from './common';
import { DurationSchema } from './procedure';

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

export const EmployeeSchema = z.object({
  id: UuidSchema,
  business_id: UuidSchema,
  /** Set when an invite is accepted. */
  user_id: UuidSchema.nullable(),
  ...required,
  ...nullable,
});
export type Employee = z.infer<typeof EmployeeSchema>;

/** The `OWNER` record is created together with the business, never added later. */
export const CreateEmployeeSchema = z.strictObject({
  business_id: UuidSchema,
  ...required,
  role: EmployeeRoleSchema.exclude(['OWNER']).default('EMPLOYEE'),
  bookable: required.bookable.default(true),
  position: optional.position.optional(),
  phone: optional.phone.optional(),
  email: optional.email.optional(),
  start_date: optional.start_date.optional(),
});
export type CreateEmployeeInput = z.input<typeof CreateEmployeeSchema>;

export const UpdateEmployeeSchema = z.strictObject({ ...required, ...nullable }).partial();
export type UpdateEmployeeInput = z.input<typeof UpdateEmployeeSchema>;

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

export const CreateEmployeeInviteSchema = z.strictObject({
  employee_id: UuidSchema,
  email: EmailSchema,
});
export type CreateEmployeeInviteInput = z.input<typeof CreateEmployeeInviteSchema>;

export const AcceptEmployeeInviteSchema = z.strictObject({ token: z.string().min(32).max(512) });
export type AcceptEmployeeInviteInput = z.input<typeof AcceptEmployeeInviteSchema>;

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
