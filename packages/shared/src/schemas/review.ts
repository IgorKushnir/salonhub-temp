import { z } from 'zod';
import { AppointmentStatusSchema } from './appointment';
import { BusinessSchema } from './business';
import {
  CurrencySchema,
  DateTimeSchema,
  MoneySchema,
  PaginationSchema,
  textSchema,
  UuidSchema,
} from './common';
import { UserSchema } from './identity';
import { LocationSchema, PublicCitySchema } from './location';
import { DurationSchema } from './procedure';

export const REVIEW_STATUSES = ['PUBLISHED', 'HIDDEN'] as const;
export const ReviewStatusSchema = z.enum(REVIEW_STATUSES);
export type ReviewStatus = z.infer<typeof ReviewStatusSchema>;

const RatingSchema = z.int().min(1).max(5);
const ReviewTextSchema = textSchema(2000);

export const ReviewSchema = z.object({
  id: UuidSchema,
  appointment_id: UuidSchema,
  /** Derived from the appointment, like the employee and the user. */
  business_id: UuidSchema,
  employee_id: UuidSchema,
  user_id: UuidSchema,
  rating: RatingSchema,
  text: ReviewTextSchema.nullable(),
  reply_text: ReviewTextSchema.nullable(),
  replied_at: DateTimeSchema.nullable(),
  /** A deleted reply is kept, but nobody sees it. */
  reply_deleted_at: DateTimeSchema.nullable(),
  status: ReviewStatusSchema,
  /** Why an admin hid the review. */
  moderation_reason: textSchema(2000).nullable(),
  created_at: DateTimeSchema,
});
export type Review = z.infer<typeof ReviewSchema>;

const PersonSchema = UserSchema.pick({ first_name: true, last_name: true });
/** What anybody sees of a review. No id of a person leaves the API. */
export const PublicReviewSchema = ReviewSchema.pick({
  id: true,
  rating: true,
  text: true,
  reply_text: true,
  replied_at: true,
  created_at: true,
}).extend({
  /** `null` when the account was deleted. */
  author: PersonSchema.nullable(),
  employee: PersonSchema,
  procedure: z.object({ name: z.string() }),
});
export type PublicReview = z.infer<typeof PublicReviewSchema>;

/** A review as its author sees it. A hidden one is shown to them too, without the reason. */
export const MyReviewSchema = PublicReviewSchema.omit({ author: true }).extend({
  status: ReviewStatusSchema,
  visit_starts_at: DateTimeSchema,
  business: BusinessSchema.pick({ name: true, timezone: true }).extend({
    /** `null` when the business has no public page now. */
    slug: BusinessSchema.shape.slug.nullable(),
  }),
});
export type MyReview = z.infer<typeof MyReviewSchema>;

export const MyReviewQuerySchema = PaginationSchema;
export type MyReviewQuery = z.infer<typeof MyReviewQuerySchema>;

export const CreateReviewSchema = z.strictObject({
  appointment_id: UuidSchema,
  rating: RatingSchema,
  text: ReviewTextSchema.optional(),
});
export type CreateReviewInput = z.input<typeof CreateReviewSchema>;

export const ReplyToReviewSchema = z.strictObject({ reply_text: ReviewTextSchema });
export type ReplyToReviewInput = z.input<typeof ReplyToReviewSchema>;

/** The form of a client: no stars are chosen at first, and an empty text is none. */
export const ReviewFormSchema = z.strictObject({
  rating: RatingSchema,
  text: z
    .string()
    .trim()
    .max(2000)
    .transform((text) => text || undefined),
});
export type ReviewFormInput = z.input<typeof ReviewFormSchema>;
export type ReviewFormOutput = z.output<typeof ReviewFormSchema>;

export const ModerateReviewSchema = z
  .strictObject({ status: ReviewStatusSchema, reason: textSchema(2000).optional() })
  .superRefine((moderation, ctx) => {
    if (moderation.status === 'HIDDEN' && !moderation.reason) {
      ctx.addIssue({ code: 'custom', path: ['reason'], message: 'Reason is required' });
    }
  });
export type ModerateReviewInput = z.input<typeof ModerateReviewSchema>;

export const ReviewQuerySchema = PaginationSchema.extend({ employee_id: UuidSchema.optional() });
export type ReviewQuery = z.infer<typeof ReviewQuerySchema>;

/** The review of a business as its owner and managers see it. No contacts and no reasons. */
export const BusinessReviewSchema = PublicReviewSchema.extend({
  status: ReviewStatusSchema,
  visit_starts_at: DateTimeSchema,
  /** Only for a reply that was first posted not long ago. */
  can_delete_reply: z.boolean(),
});
export type BusinessReview = z.infer<typeof BusinessReviewSchema>;

export const BusinessReviewQuerySchema = PaginationSchema.extend({
  /** Only published reviews without a reply. Text, because it is part of the address. */
  unanswered: z.stringbool({ truthy: ['true'], falsy: ['false'] }).default(false),
});
export type BusinessReviewQuery = z.infer<typeof BusinessReviewQuerySchema>;

export const VISIT_PERIODS = ['upcoming', 'past'] as const;
export type VisitPeriod = (typeof VISIT_PERIODS)[number];
export const VisitQuerySchema = PaginationSchema.extend({
  period: z.enum(VISIT_PERIODS).default('upcoming'),
});
export type VisitQuery = z.infer<typeof VisitQuerySchema>;

/** A visit as the person who booked it sees it, with their review of it. */
export const ClientVisitSchema = z.object({
  id: UuidSchema,
  starts_at: DateTimeSchema,
  ends_at: DateTimeSchema,
  status: AppointmentStatusSchema,
  price: MoneySchema,
  currency: CurrencySchema,
  duration_min: DurationSchema,
  business: BusinessSchema.pick({ name: true, timezone: true }).extend({
    /** `null` while the business has no public page. */
    slug: BusinessSchema.shape.slug.nullable(),
    location: z
      .object({ address: LocationSchema.shape.address, city: PublicCitySchema })
      .nullable(),
  }),
  procedure: z.object({ name: z.string() }),
  employee: PersonSchema,
  review: ReviewSchema.pick({
    rating: true,
    text: true,
    reply_text: true,
    replied_at: true,
    created_at: true,
    status: true,
  }).nullable(),
  can_review: z.boolean(),
});
export type ClientVisit = z.infer<typeof ClientVisitSchema>;
