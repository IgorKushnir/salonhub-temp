/**
 * What the admin panel gets. Every schema lists its fields on purpose instead of reusing a whole
 * record, so a new field of a business, an employee or a user never reaches admins by accident.
 */
import { z } from 'zod';
import { BusinessSchema, MODERATION_ACTIONS, REVIEW_REQUIREMENTS } from './business';
import { CatalogSuggestionSchema } from './catalog-suggestion';
import {
  DateTimeSchema,
  EmailSchema,
  LocalizedNameSchema,
  SlugSchema,
  textSchema,
  TimeSchema,
  UuidSchema,
  WeekdaySchema,
} from './common';
import { EmployeeSchema, InviteStatusSchema, InviteTokenSchema } from './employee';
import { UserSchema } from './identity';
import { LocationSchema } from './location';
import { ProcedureStatusSchema, PublicProcedureSchema } from './procedure';

const PersonSchema = UserSchema.pick({ first_name: true, last_name: true });

export const AdminSchema = PersonSchema.extend({
  id: UuidSchema,
  /** The email the invite was sent to, not the contact of the account. */
  email: EmailSchema.nullable(),
});
export type Admin = z.infer<typeof AdminSchema>;

export const AdminInviteSchema = z.object({
  id: UuidSchema,
  email: EmailSchema,
  status: InviteStatusSchema,
  expires_at: DateTimeSchema,
  created_at: DateTimeSchema,
});
export type AdminInvite = z.infer<typeof AdminInviteSchema>;

export const CreateAdminInviteSchema = z.strictObject({
  email: z.string().trim().pipe(EmailSchema),
});
export type CreateAdminInviteInput = z.input<typeof CreateAdminInviteSchema>;

/** The only answer that contains the token: it cannot be shown again. */
export const CreatedAdminInviteSchema = AdminInviteSchema.extend({ token: InviteTokenSchema });
export type CreatedAdminInvite = z.infer<typeof CreatedAdminInviteSchema>;

/** Does not name the invited email: whoever has the link could otherwise register it. */
export const AdminInvitePreviewSchema = z.object({ expires_at: DateTimeSchema });
export type AdminInvitePreview = z.infer<typeof AdminInvitePreviewSchema>;

/** One business in the list of those that wait for approval. */
export const AdminBusinessItemSchema = BusinessSchema.pick({
  id: true,
  name: true,
  type: true,
}).extend({
  category: LocalizedNameSchema,
  city: LocalizedNameSchema.nullable(),
  submitted_at: DateTimeSchema,
  /** It waits again because its owner changed it after an approval. */
  approved_before: z.boolean(),
});
export type AdminBusinessItem = z.infer<typeof AdminBusinessItemSchema>;

const AdminProcedureSchema = PublicProcedureSchema.omit({ images: true, is_bookable: true }).extend(
  {
    status: ProcedureStatusSchema,
    online_booking: z.boolean(),
    employee_ids: z.array(UuidSchema),
  },
);
export type AdminProcedure = z.infer<typeof AdminProcedureSchema>;

/** Everything needed to judge a business. Private contacts are left out, not hidden on the page. */
export const AdminBusinessDetailsSchema = BusinessSchema.pick({
  id: true,
  slug: true,
  name: true,
  type: true,
  description: true,
  phones: true,
  social_links: true,
  currency: true,
  timezone: true,
  status: true,
  updated_at: true,
}).extend({
  category: LocalizedNameSchema,
  submitted_at: DateTimeSchema,
  owner: PersonSchema,
  location: LocationSchema.pick({ address: true, directions_note: true, geo: true })
    .extend({ city: LocalizedNameSchema, district: LocalizedNameSchema.nullable() })
    .nullable(),
  working_hours: z.array(
    z.object({
      weekday: WeekdaySchema,
      opens_at: TimeSchema.nullable(),
      closes_at: TimeSchema.nullable(),
      is_closed: z.boolean(),
    }),
  ),
  procedures: z.array(AdminProcedureSchema),
  employees: z.array(
    EmployeeSchema.pick({
      id: true,
      first_name: true,
      last_name: true,
      position: true,
      role: true,
      is_active: true,
      bookable: true,
    }),
  ),
  /** Newest first. */
  decisions: z.array(
    z.object({
      action: z.enum(MODERATION_ACTIONS),
      reason: z.string().nullable(),
      created_at: DateTimeSchema,
      admin: PersonSchema,
    }),
  ),
  missing_for_review: z.array(z.enum(REVIEW_REQUIREMENTS)),
});
export type AdminBusinessDetails = z.infer<typeof AdminBusinessDetailsSchema>;

const ReviewReasonSchema = textSchema(2000);
/** The version of the business the admin has read; a newer one refuses the decision. */
const seen = { updated_at: DateTimeSchema };
export const ReviewDecisionSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('APPROVE'), ...seen }),
  z.strictObject({ action: z.literal('REJECT'), reason: ReviewReasonSchema, ...seen }),
]);
export type ReviewDecisionInput = z.input<typeof ReviewDecisionSchema>;
export type ReviewDecision = z.output<typeof ReviewDecisionSchema>;

/** The dialog that rejects a business. */
export const RejectBusinessFormSchema = z.strictObject({ reason: ReviewReasonSchema });
export type RejectBusinessFormInput = z.input<typeof RejectBusinessFormSchema>;

/** A suggestion that waits for an answer. The business may be a draft, so only its name is given. */
export const AdminSuggestionSchema = CatalogSuggestionSchema.pick({
  id: true,
  kind: true,
  name: true,
  comment: true,
  category: true,
  nearest_category: true,
  created_at: true,
}).extend({ business: BusinessSchema.pick({ name: true }) });
export type AdminSuggestion = z.infer<typeof AdminSuggestionSchema>;

/** The dialog that adds a suggestion to the catalog. */
export const AddSuggestionFormSchema = z.strictObject({
  name: LocalizedNameSchema,
  slug: SlugSchema,
});
export type AddSuggestionFormInput = z.input<typeof AddSuggestionFormSchema>;
export const UseExistingFormSchema = z.strictObject({ target_id: UuidSchema });
export type UseExistingFormInput = z.input<typeof UseExistingFormSchema>;
export const RejectSuggestionFormSchema = z.strictObject({ reason: textSchema(500) });
export type RejectSuggestionFormInput = z.input<typeof RejectSuggestionFormSchema>;

export const SuggestionDecisionSchema = z.discriminatedUnion('action', [
  AddSuggestionFormSchema.extend({ action: z.literal('ADD') }),
  UseExistingFormSchema.extend({ action: z.literal('USE_EXISTING') }),
  RejectSuggestionFormSchema.extend({ action: z.literal('REJECT') }),
]);
export type SuggestionDecisionInput = z.input<typeof SuggestionDecisionSchema>;
export type SuggestionDecision = z.output<typeof SuggestionDecisionSchema>;
