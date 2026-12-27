import { z } from 'zod';
import { CalendarDateSchema } from './appointment';
import { CurrencySchema, DateSchema, UuidSchema } from './common';

export const STATISTICS_VIEWS = ['month', 'week'] as const;
export const StatisticsViewSchema = z.enum(STATISTICS_VIEWS);
export type StatisticsView = z.infer<typeof StatisticsViewSchema>;

/** The week or month around `date`, of the whole business or of one employee. */
export const StatisticsQuerySchema = z.strictObject({
  view: StatisticsViewSchema,
  date: CalendarDateSchema,
  employee_id: UuidSchema.optional(),
});
export type StatisticsQuery = z.infer<typeof StatisticsQuerySchema>;

/** Sums of many prices, so without the limit that `MoneySchema` has for one. */
const RevenueSchema = z.int().min(0);
const CountSchema = z.int().min(0);
const totals = { revenue: RevenueSchema, visits: CountSchema };

export const StatisticsSchema = z.object({
  /** First and last local date of the period, both included. */
  from: DateSchema,
  to: DateSchema,
  currency: CurrencySchema,
  ...totals,
  previous_revenue: RevenueSchema,
  previous_visits: CountSchema,
  /** Days of a week or 7-day parts of a month; `date` is the first day of the part. */
  points: z.array(z.object({ date: DateSchema, ...totals })),
  /** The most frequent first. */
  procedures: z.array(z.object({ id: UuidSchema, name: z.string(), visits: CountSchema })),
  /** The highest revenue first. */
  employees: z.array(
    z.object({
      id: UuidSchema,
      first_name: z.string(),
      last_name: z.string().nullable(),
      ...totals,
    }),
  ),
});
export type Statistics = z.infer<typeof StatisticsSchema>;
