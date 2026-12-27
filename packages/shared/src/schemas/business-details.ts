import { z } from 'zod';
import {
  BusinessSchema,
  ModerationEventSchema,
  REVIEW_REQUIREMENTS,
  WorkingHourSchema,
} from './business';
import { PublicNodeSchema } from './catalog';
import { DateTimeSchema, TimeSchema, WeekdaySchema } from './common';
import { EmployeeRoleSchema, PublicEmployeeSchema } from './employee';
import { LocationSchema, PublicCitySchema } from './location';
import { PublicImageSchema } from './media';
import { PublicProcedureSchema } from './procedure';

/** Everything the management pages of one business show, for its staff. */
export const OwnedBusinessDetailsSchema = BusinessSchema.extend({
  /** Decides what the pages offer; the API checks the role anyway. */
  my_role: EmployeeRoleSchema,
  location: LocationSchema.nullable(),
  working_hours: z.array(WorkingHourSchema),
  /** When it last began to wait for approval. */
  submitted_at: DateTimeSchema.nullable(),
  missing_for_review: z.array(z.enum(REVIEW_REQUIREMENTS)),
  /** Who decided is not told. */
  latest_decision: ModerationEventSchema.pick({
    action: true,
    reason: true,
    created_at: true,
  }).nullable(),
  /** Changed while hidden, so showing it needs a new approval. */
  has_unapproved_changes: z.boolean(),
});
export type OwnedBusinessDetails = z.infer<typeof OwnedBusinessDetailsSchema>;

/** A business of somebody else where the user works. */
export const WorkingBusinessSchema = BusinessSchema.pick({
  id: true,
  name: true,
  type: true,
  category_id: true,
  status: true,
}).extend({ role: EmployeeRoleSchema.exclude(['OWNER']) });
export type WorkingBusiness = z.infer<typeof WorkingBusinessSchema>;

/** Services shown on a card. */
export const MAX_CARD_PROCEDURES = 3;

/** Item of the public search. Narrow on purpose: no owner, status or contacts. */
export const BusinessCardSchema = BusinessSchema.pick({
  id: true,
  slug: true,
  name: true,
  type: true,
  currency: true,
  rating_avg: true,
  reviews_count: true,
}).extend({
  category: PublicNodeSchema,
  address: LocationSchema.shape.address,
  city: PublicCitySchema,
  /** The cover, or else the first gallery photo. */
  image: PublicImageSchema.nullable(),
  procedures: z
    .array(PublicProcedureSchema.pick({ id: true, name: true, price: true, price_type: true }))
    .max(MAX_CARD_PROCEDURES),
});
export type BusinessCard = z.infer<typeof BusinessCardSchema>;

/** Public page: active procedures, and employees who are active and bookable. */
export const PublicBusinessDetailsSchema = BusinessSchema.pick({
  id: true,
  slug: true,
  name: true,
  type: true,
  description: true,
  currency: true,
  timezone: true,
  phones: true,
  social_links: true,
  rating_avg: true,
  reviews_count: true,
}).extend({
  category: PublicNodeSchema,
  location: LocationSchema.pick({ address: true, geo: true, directions_note: true }).extend({
    city: PublicCitySchema,
    district: PublicNodeSchema.nullable(),
  }),
  working_hours: z.array(
    z.object({
      weekday: WeekdaySchema,
      opens_at: TimeSchema.nullable(),
      closes_at: TimeSchema.nullable(),
      is_closed: z.boolean(),
    }),
  ),
  /** Logo, cover, then the gallery in its order. */
  images: z.array(PublicImageSchema),
  procedures: z.array(PublicProcedureSchema),
  employees: z.array(PublicEmployeeSchema.extend({ avatar: PublicImageSchema.nullable() })),
});
export type PublicBusinessDetails = z.infer<typeof PublicBusinessDetailsSchema>;
