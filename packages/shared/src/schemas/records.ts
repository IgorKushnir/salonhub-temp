/**
 * Server-only shapes: they add stored hashes and deletion marks to the client-facing views. Exported from
 * `@salonhub/shared/server`, never from the root entry.
 */
import { z } from 'zod';
import { BusinessSchema } from './business';
import { DateTimeSchema, UuidSchema } from './common';
import { EmployeeInviteSchema } from './employee';
import { OtpPurposeSchema, SessionSchema, UserSchema } from './identity';

const HashSchema = z.string().min(1);

export const UserRecordSchema = UserSchema.extend({
  password_hash: HashSchema.nullable(),
  /** When the owner proved the email, for example by signing in with a provider. */
  email_verified_at: DateTimeSchema.nullable(),
  /** Set on an anonymized account, which has no contacts. */
  deleted_at: DateTimeSchema.nullable(),
});
export type UserRecord = z.infer<typeof UserRecordSchema>;

/** `deleted_at` never leaves the API: a deleted business is reported as not found. */
export const BusinessRecordSchema = BusinessSchema.extend({
  deleted_at: DateTimeSchema.nullable(),
});
export type BusinessRecord = z.infer<typeof BusinessRecordSchema>;

export const OtpCodeRecordSchema = z.object({
  id: UuidSchema,
  destination: z.string().min(1),
  purpose: OtpPurposeSchema,
  code_hash: HashSchema,
  expires_at: DateTimeSchema,
  attempts: z.int().min(0),
  consumed_at: DateTimeSchema.nullable(),
  created_at: DateTimeSchema,
});
export type OtpCodeRecord = z.infer<typeof OtpCodeRecordSchema>;

export const SessionRecordSchema = SessionSchema.extend({ refresh_token_hash: HashSchema });
export type SessionRecord = z.infer<typeof SessionRecordSchema>;

export const EmployeeInviteRecordSchema = EmployeeInviteSchema.extend({ token_hash: HashSchema });
export type EmployeeInviteRecord = z.infer<typeof EmployeeInviteRecordSchema>;
