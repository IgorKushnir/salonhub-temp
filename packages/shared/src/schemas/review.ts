import { z } from 'zod';
import { DateTimeSchema, PaginationSchema, textSchema, UuidSchema } from './common';
import { UserSchema } from './identity';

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
});
export type PublicReview = z.infer<typeof PublicReviewSchema>;

export const CreateReviewSchema = z.strictObject({
  appointment_id: UuidSchema,
  rating: RatingSchema,
  text: ReviewTextSchema.optional(),
});
export type CreateReviewInput = z.input<typeof CreateReviewSchema>;

export const ReplyToReviewSchema = z.strictObject({ reply_text: ReviewTextSchema });
export type ReplyToReviewInput = z.input<typeof ReplyToReviewSchema>;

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
