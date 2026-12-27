/**
 * Server-only shapes: they add stored hashes and deletion marks to the client-facing views. Exported from
 * `@salonhub/shared/server`, never from the root entry.
 */
import { z } from 'zod';
import { AdminInviteSchema } from './admin';
import { BusinessSchema } from './business';
import { CatalogSuggestionSchema } from './catalog-suggestion';
import { ClientSchema } from './client';
import { DateTimeSchema, SlugSchema, UuidSchema } from './common';
import { DiscountSchema } from './discount';
import { EmployeeInviteSchema, EmployeeSchema } from './employee';
import { OtpPurposeSchema, SessionSchema, UserSchema } from './identity';
import { ProcedureSchema } from './procedure';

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
  submitted_at: DateTimeSchema.nullable(),
  /** The first approval. */
  published_at: DateTimeSchema.nullable(),
  has_unapproved_changes: z.boolean(),
  deleted_at: DateTimeSchema.nullable(),
});
export type BusinessRecord = z.infer<typeof BusinessRecordSchema>;

/** An earlier web address of a business that has been public. */
export const BusinessSlugRedirectRecordSchema = z.object({
  slug: SlugSchema,
  business_id: UuidSchema,
  created_at: DateTimeSchema,
});
export type BusinessSlugRedirectRecord = z.infer<typeof BusinessSlugRedirectRecordSchema>;

/** `deleted_at` never leaves the API: a deleted record is reported as not found. */
export const ProcedureRecordSchema = ProcedureSchema.safeExtend({
  suggestion_id: UuidSchema.nullable(),
  deleted_at: DateTimeSchema.nullable(),
});
export type ProcedureRecord = z.infer<typeof ProcedureRecordSchema>;

export const EmployeeRecordSchema = EmployeeSchema.extend({
  deleted_at: DateTimeSchema.nullable(),
});
export type EmployeeRecord = z.infer<typeof EmployeeRecordSchema>;

/** A deleted client that visits still refer to has no personal data. */
export const ClientRecordSchema = ClientSchema.extend({
  deleted_at: DateTimeSchema.nullable(),
});
export type ClientRecord = z.infer<typeof ClientRecordSchema>;

/** The answer is stored as ids; the view for the business contains the names. */
export const CatalogSuggestionRecordSchema = CatalogSuggestionSchema.omit({
  category: true,
  nearest_category: true,
  result: true,
}).extend({
  business_id: UuidSchema,
  category_id: UuidSchema.nullable(),
  nearest_category_id: UuidSchema.nullable(),
  result_category_id: UuidSchema.nullable(),
  result_group_id: UuidSchema.nullable(),
  decided_at: DateTimeSchema.nullable(),
  /** The admin; `null` also after their account was deleted. */
  decided_by: UuidSchema.nullable(),
});
export type CatalogSuggestionRecord = z.infer<typeof CatalogSuggestionRecordSchema>;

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

export const AdminInviteRecordSchema = AdminInviteSchema.extend({
  token_hash: HashSchema,
  /** `null` for an invite of the server command. */
  created_by: UuidSchema.nullable(),
  accepted_by: UuidSchema.nullable(),
});
export type AdminInviteRecord = z.infer<typeof AdminInviteRecordSchema>;

/** A ready discount as stored: the client shape plus the business and the creation time. */
export const DiscountRecordSchema = DiscountSchema.safeExtend({
  business_id: UuidSchema,
  created_at: DateTimeSchema,
});
export type DiscountRecord = z.infer<typeof DiscountRecordSchema>;
