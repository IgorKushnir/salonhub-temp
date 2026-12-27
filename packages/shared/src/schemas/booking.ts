import { z } from 'zod';
import { CalendarDateSchema, CreateOnlineAppointmentSchema } from './appointment';
import { BusinessSchema } from './business';
import { PublicNodeSchema } from './catalog';
import { ClientNameSchema } from './client';
import {
  DateSchema,
  DateTimeSchema,
  emptyAsNull,
  LocaleSchema,
  MoneySchema,
  SlugSchema,
  UuidSchema,
} from './common';
import { PublicEmployeeSchema } from './employee';
import { FormPhoneSchema, OtpCodeValueSchema } from './identity';
import { LocationSchema, PublicCitySchema } from './location';
import { PublicImageSchema } from './media';
import { DurationSchema, PriceTypeSchema, ProcedureSchema } from './procedure';
import { refineDays } from './schedule';

/** The address of a procedure on the public pages: `:id` is the procedure. */
export const BookingParamsSchema = z.strictObject({ slug: SlugSchema, id: UuidSchema });

/** Everything the booking page shows except the free times, which change all the time. */
export const BookingOptionsSchema = z.object({
  business: BusinessSchema.pick({
    id: true,
    slug: true,
    name: true,
    phones: true,
    timezone: true,
    currency: true,
  }).extend({
    location: z.object({
      address: LocationSchema.shape.address,
      city: PublicCitySchema,
      district: PublicNodeSchema.nullable(),
    }),
    logo: PublicImageSchema.nullable(),
  }),
  procedure: z.object({ id: ProcedureSchema.shape.id, name: ProcedureSchema.shape.name }),
  /** Who performs the procedure, with their own price and duration. Never empty. */
  employees: z
    .array(
      PublicEmployeeSchema.extend({
        avatar: PublicImageSchema.nullable(),
        price: MoneySchema.nullable(),
        price_type: PriceTypeSchema,
        duration_min: DurationSchema,
      }),
    )
    .min(1),
  booking_max_horizon_days: BusinessSchema.shape.booking_max_horizon_days,
  /** Whether codes can be sent, so that a visit can be booked without an account. */
  guest_booking: z.boolean(),
});
export type BookingOptions = z.infer<typeof BookingOptionsSchema>;
export type BookingEmployee = BookingOptions['employees'][number];

/** The size of the month grid, so one month needs one request. */
export const MAX_FREE_DAYS = 42;
/** Local dates of the business, both inclusive. */
export const FreeTimesQuerySchema = z
  .strictObject({ employee_id: UuidSchema, from: CalendarDateSchema, to: CalendarDateSchema })
  .superRefine(refineDays(MAX_FREE_DAYS));
export type FreeTimesQueryInput = z.input<typeof FreeTimesQuerySchema>;
export type FreeTimesQuery = z.infer<typeof FreeTimesQuerySchema>;

/** Only start times: the answer never says why others are missing. Days without any are left out. */
export const FreeDaySchema = z.object({ date: DateSchema, starts_at: z.array(DateTimeSchema) });
export type FreeDay = z.infer<typeof FreeDaySchema>;

/** Only complete Ukrainian numbers, which also keeps out expensive foreign ones. */
export const RequestBookingCodeSchema = z.strictObject({
  phone: FormPhoneSchema,
  locale: LocaleSchema,
});
export type RequestBookingCodeInput = z.input<typeof RequestBookingCodeSchema>;

/** Booked without an account, with a code sent to the phone. */
export const CreateGuestAppointmentSchema = CreateOnlineAppointmentSchema.extend({
  first_name: ClientNameSchema,
  last_name: ClientNameSchema.optional(),
  phone: FormPhoneSchema,
  code: OtpCodeValueSchema,
});
export type CreateGuestAppointmentInput = z.input<typeof CreateGuestAppointmentSchema>;

/** The first step of the guest form. The second one is `OtpFormSchema`. */
export const GuestContactFormSchema = CreateGuestAppointmentSchema.pick({
  first_name: true,
  phone: true,
}).extend({ last_name: emptyAsNull(ClientNameSchema) });
export type GuestContactFormInput = z.input<typeof GuestContactFormSchema>;
export type GuestContactFormOutput = z.output<typeof GuestContactFormSchema>;
