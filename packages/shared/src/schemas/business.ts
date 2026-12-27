import { z } from 'zod';
import {
  CurrencySchema,
  DateTimeSchema,
  DEFAULT_CURRENCY,
  DEFAULT_TIMEZONE,
  MAX_INT,
  PaginationSchema,
  PhoneSchema,
  SlugSchema,
  textSchema,
  TimeSchema,
  TimezoneSchema,
  UuidSchema,
  WeekdaySchema,
} from './common';
import { FormPhoneSchema } from './identity';

export const BUSINESS_TYPES = ['SALON', 'MASTER'] as const;
export const BusinessTypeSchema = z.enum(BUSINESS_TYPES);
export type BusinessType = z.infer<typeof BusinessTypeSchema>;

export const BUSINESS_STATUSES = [
  'DRAFT',
  'PENDING_REVIEW',
  'PUBLISHED',
  'REJECTED',
  'HIDDEN',
] as const;
export const BusinessStatusSchema = z.enum(BUSINESS_STATUSES);
export type BusinessStatus = z.infer<typeof BusinessStatusSchema>;

/** What a business needs before an admin can approve it. */
export const REVIEW_REQUIREMENTS = ['location', 'working_hours', 'active_procedure'] as const;
export type ReviewRequirement = (typeof REVIEW_REQUIREMENTS)[number];

export const SOCIAL_NETWORKS = ['instagram', 'facebook', 'tiktok', 'website'] as const;

export const BusinessPhoneSchema = z.strictObject({
  number: PhoneSchema,
  label: textSchema(60).optional(),
});
export type BusinessPhone = z.infer<typeof BusinessPhoneSchema>;

export const SocialLinksSchema = z.partialRecord(
  z.enum(SOCIAL_NETWORKS),
  z.url({ protocol: /^https?$/ }).max(500),
);
export type SocialLinks = z.infer<typeof SocialLinksSchema>;

export const MAX_BUSINESS_PHONES = 10;

/** Fields the owner controls, without defaults so they can be reused by the update contract. */
const editable = {
  type: BusinessTypeSchema,
  name: textSchema(120),
  slug: SlugSchema,
  category_id: UuidSchema,
  timezone: TimezoneSchema,
  phones: z.array(BusinessPhoneSchema).max(MAX_BUSINESS_PHONES),
  social_links: SocialLinksSchema,
  booking_min_lead_minutes: z.int().min(0).max(MAX_INT),
  booking_max_horizon_days: z.int().min(1).max(365),
};
const DescriptionSchema = textSchema(5000);

/** `rating_avg` and `reviews_count` are read-only aggregates of published reviews. */
export const BusinessSchema = z.object({
  id: UuidSchema,
  owner_id: UuidSchema,
  ...editable,
  description: DescriptionSchema.nullable(),
  status: BusinessStatusSchema,
  currency: CurrencySchema,
  rating_avg: z.number().min(0).max(5).multipleOf(0.1),
  reviews_count: z.int().min(0),
  created_at: DateTimeSchema,
  updated_at: DateTimeSchema,
});
export type Business = z.infer<typeof BusinessSchema>;

export const CreateBusinessSchema = z.strictObject({
  ...editable,
  description: DescriptionSchema.optional(),
  currency: CurrencySchema.default(DEFAULT_CURRENCY),
  timezone: editable.timezone.default(DEFAULT_TIMEZONE),
  phones: editable.phones.default([]),
  social_links: editable.social_links.default({}),
  booking_min_lead_minutes: editable.booking_min_lead_minutes.default(60),
  booking_max_horizon_days: editable.booking_max_horizon_days.default(60),
});
export type CreateBusinessInput = z.input<typeof CreateBusinessSchema>;
export type CreateBusinessOutput = z.output<typeof CreateBusinessSchema>;

export const UpdateBusinessSchema = z
  .strictObject({ ...editable, description: DescriptionSchema.nullable() })
  .partial();
export type UpdateBusinessInput = z.input<typeof UpdateBusinessSchema>;

/** The info page: empty texts mean "not set", and phones must be complete Ukrainian numbers. */
export const BusinessInfoFormSchema = z.strictObject({
  type: editable.type,
  name: editable.name,
  slug: editable.slug,
  category_id: editable.category_id,
  description: z
    .string()
    .trim()
    .max(5000)
    .transform((text) => text || null),
  phones: z.array(BusinessPhoneSchema.extend({ number: FormPhoneSchema })).max(MAX_BUSINESS_PHONES),
  social_links: z.preprocess(
    (links) =>
      Object.fromEntries(
        Object.entries(links as Record<string, string>)
          .map(([network, url]) => [network, url.trim()])
          .filter(([, url]) => url),
      ),
    SocialLinksSchema,
  ) as z.ZodType<SocialLinks, Record<(typeof SOCIAL_NETWORKS)[number], string>>,
});
export type BusinessInfoFormInput = z.input<typeof BusinessInfoFormSchema>;
export type BusinessInfoFormOutput = z.output<typeof BusinessInfoFormSchema>;

/** The signed-in user's own businesses, in any status. */
export const OwnedBusinessQuerySchema = PaginationSchema.extend({
  status: BusinessStatusSchema.optional(),
});
export type OwnedBusinessQuery = z.infer<typeof OwnedBusinessQuerySchema>;

const workingHour = {
  weekday: WeekdaySchema,
  opens_at: TimeSchema.nullable(),
  closes_at: TimeSchema.nullable(),
  is_closed: z.boolean(),
};

function refineHours(
  day: { opens_at?: string | null; closes_at?: string | null; is_closed: boolean },
  ctx: z.RefinementCtx,
) {
  if (day.is_closed) return;
  for (const field of ['opens_at', 'closes_at'] as const) {
    if (!day[field]) {
      ctx.addIssue({ code: 'custom', path: [field], message: 'Required on an open day' });
    }
  }
  if (day.opens_at && day.closes_at && day.opens_at >= day.closes_at) {
    ctx.addIssue({ code: 'custom', path: ['closes_at'], message: 'Must be later than opens_at' });
  }
}

export const WorkingHourSchema = z
  .object({ id: UuidSchema, business_id: UuidSchema, ...workingHour })
  .superRefine(refineHours);
export type WorkingHour = z.infer<typeof WorkingHourSchema>;

export const WorkingHourInputSchema = z
  .strictObject({
    ...workingHour,
    opens_at: workingHour.opens_at.default(null),
    closes_at: workingHour.closes_at.default(null),
    is_closed: workingHour.is_closed.default(false),
  })
  .superRefine(refineHours);

/** Replaces the whole week. */
export const SetWorkingHoursSchema = z.strictObject({
  days: z
    .array(WorkingHourInputSchema)
    .max(7)
    .superRefine((days, ctx) => {
      const seen = new Set<number>();
      days.forEach((day, index) => {
        if (seen.has(day.weekday)) {
          ctx.addIssue({ code: 'custom', path: [index, 'weekday'], message: 'Duplicate weekday' });
        }
        seen.add(day.weekday);
      });
    }),
});
export type SetWorkingHoursInput = z.input<typeof SetWorkingHoursSchema>;

export const MODERATION_ACTIONS = ['APPROVE', 'REJECT', 'HIDE', 'UNHIDE'] as const;
export const ModerationActionSchema = z.enum(MODERATION_ACTIONS);
export type ModerationAction = z.infer<typeof ModerationActionSchema>;

export const ModerationEventSchema = z.object({
  id: UuidSchema,
  business_id: UuidSchema,
  action: ModerationActionSchema,
  admin_id: UuidSchema,
  reason: textSchema(2000).nullable(),
  created_at: DateTimeSchema,
});
export type ModerationEvent = z.infer<typeof ModerationEventSchema>;

export const CreateModerationEventSchema = z
  .strictObject({ action: ModerationActionSchema, reason: textSchema(2000).optional() })
  .superRefine((event, ctx) => {
    if ((event.action === 'REJECT' || event.action === 'HIDE') && !event.reason) {
      ctx.addIssue({ code: 'custom', path: ['reason'], message: 'Reason is required' });
    }
  });
export type CreateModerationEventInput = z.input<typeof CreateModerationEventSchema>;

/**
 * The page with the limits of online booking. Its choices are texts, because radio buttons and
 * selects have them. `other` opens a second list of times.
 */
export const OTHER_LEAD = 'other';
const minutesOrDays = z.string().regex(/^\d+$/).transform(Number);
export const BookingSettingsFormSchema = z
  .strictObject({ lead: z.string(), other_lead: z.string(), horizon: z.string() })
  .refine(({ lead, other_lead }) => lead !== OTHER_LEAD || other_lead, { path: ['other_lead'] })
  .transform(({ lead, other_lead, horizon }) => ({
    booking_min_lead_minutes: lead === OTHER_LEAD ? other_lead : lead,
    booking_max_horizon_days: horizon,
  }))
  .pipe(
    z.object({
      booking_min_lead_minutes: minutesOrDays.pipe(editable.booking_min_lead_minutes),
      booking_max_horizon_days: minutesOrDays.pipe(editable.booking_max_horizon_days),
    }),
  );
export type BookingSettingsFormInput = z.input<typeof BookingSettingsFormSchema>;
export type BookingSettingsFormOutput = z.output<typeof BookingSettingsFormSchema>;
