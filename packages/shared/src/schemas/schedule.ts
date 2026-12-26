import { z } from 'zod';
import {
  DateSchema,
  DateTimeSchema,
  textSchema,
  TimeSchema,
  UuidSchema,
  WeekdaySchema,
} from './common';

export function refineTimes(range: { start: string; end: string }, ctx: z.RefinementCtx) {
  if (range.end <= range.start) {
    ctx.addIssue({ code: 'custom', path: ['end'], message: 'End must be later than start' });
  }
}

export function refineInstants(
  range: { starts_at: string; ends_at: string },
  ctx: z.RefinementCtx,
) {
  if (Date.parse(range.ends_at) <= Date.parse(range.starts_at)) {
    ctx.addIssue({ code: 'custom', path: ['ends_at'], message: 'End must be later than start' });
  }
}

/** An inclusive range of 1 to `max` dates. */
export const refineDays =
  (max: number) => (range: { from: string; to: string }, ctx: z.RefinementCtx) => {
    const days = (Date.parse(range.to) - Date.parse(range.from)) / 86_400_000 + 1;
    if (days < 1) {
      ctx.addIssue({ code: 'custom', path: ['to'], message: 'Must not be before from' });
    } else if (days > max) {
      ctx.addIssue({ code: 'custom', path: ['to'], message: `At most ${max} days` });
    }
  };

const shift = { date: DateSchema, start: TimeSchema, end: TimeSchema };

export const ShiftSchema = z
  .object({
    id: UuidSchema,
    employee_id: UuidSchema,
    ...shift,
    /** Added or edited by hand; generation never overwrites it. */
    is_manual: z.boolean(),
  })
  .superRefine(refineTimes);
export type Shift = z.infer<typeof ShiftSchema>;

export const CreateShiftSchema = z
  .strictObject({ employee_id: UuidSchema, ...shift })
  .superRefine(refineTimes);
export type CreateShiftInput = z.input<typeof CreateShiftSchema>;

/** Start and end are sent together so the range can be validated. */
export const UpdateShiftSchema = z
  .strictObject({ start: TimeSchema, end: TimeSchema })
  .superRefine(refineTimes);
export type UpdateShiftInput = z.input<typeof UpdateShiftSchema>;

const template = { weekday: WeekdaySchema, start: TimeSchema, end: TimeSchema };

export const ShiftTemplateSchema = z
  .object({ id: UuidSchema, employee_id: UuidSchema, ...template })
  .superRefine(refineTimes);
export type ShiftTemplate = z.infer<typeof ShiftTemplateSchema>;

/** One period of a working week. */
export const WeeklyHourSchema = z.object(template);
export type WeeklyHour = z.infer<typeof WeeklyHourSchema>;

/** Replaces the whole week. A weekday that is not there is a day off. */
export const SetWeeklyHoursSchema = z
  .array(z.strictObject(template).superRefine(refineTimes))
  .max(7)
  .superRefine((days, ctx) => {
    const seen = new Set<number>();
    days.forEach(({ weekday }, index) => {
      if (seen.has(weekday)) {
        ctx.addIssue({ code: 'custom', path: [index, 'weekday'], message: 'Duplicate weekday' });
      }
      seen.add(weekday);
    });
  });

export const CreateShiftTemplateSchema = z
  .strictObject({ employee_id: UuidSchema, ...template })
  .superRefine(refineTimes);
export type CreateShiftTemplateInput = z.input<typeof CreateShiftTemplateSchema>;

export const MAX_GENERATE_DAYS = 366;
/** Inclusive date range. */
export const GenerateShiftsSchema = z
  .strictObject({ employee_id: UuidSchema, from: DateSchema, to: DateSchema })
  .superRefine(refineDays(MAX_GENERATE_DAYS));
export type GenerateShiftsInput = z.input<typeof GenerateShiftsSchema>;

export const TIME_OFF_TYPES = ['VACATION', 'SICK', 'OTHER'] as const;
export const TimeOffTypeSchema = z.enum(TIME_OFF_TYPES);
export type TimeOffType = z.infer<typeof TimeOffTypeSchema>;

const timeOff = { starts_at: DateTimeSchema, ends_at: DateTimeSchema, type: TimeOffTypeSchema };

export const TimeOffSchema = z
  .object({
    id: UuidSchema,
    employee_id: UuidSchema,
    ...timeOff,
    note: textSchema(500).nullable(),
  })
  .superRefine(refineInstants);
export type TimeOff = z.infer<typeof TimeOffSchema>;

export const CreateTimeOffSchema = z
  .strictObject({ employee_id: UuidSchema, ...timeOff, note: textSchema(500).optional() })
  .superRefine(refineInstants);
export type CreateTimeOffInput = z.input<typeof CreateTimeOffSchema>;
