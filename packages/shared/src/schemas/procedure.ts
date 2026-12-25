import { z } from 'zod';
import { MoneySchema, PaginationSchema, textSchema, UuidSchema } from './common';

export const PRICE_TYPES = ['FIXED', 'FROM', 'FREE'] as const;
export const PriceTypeSchema = z.enum(PRICE_TYPES);
export type PriceType = z.infer<typeof PriceTypeSchema>;

export const PROCEDURE_STATUSES = ['ACTIVE', 'PENDING', 'INACTIVE'] as const;
export const ProcedureStatusSchema = z.enum(PROCEDURE_STATUSES);
export type ProcedureStatus = z.infer<typeof ProcedureStatusSchema>;

export const DurationSchema = z.int().positive().max(1440);
export const BufferSchema = z.int().min(0).max(1440);

const editable = {
  group_id: UuidSchema,
  duration_min: DurationSchema,
  buffer_after_min: BufferSchema,
  price_type: PriceTypeSchema,
  online_booking: z.boolean(),
};
const CustomNameSchema = textSchema(120);

function refinePrice(
  procedure: { price_type?: PriceType; price?: number | null },
  ctx: z.RefinementCtx,
) {
  const { price_type, price } = procedure;
  if (price_type === 'FREE') {
    if (price != null) {
      ctx.addIssue({ code: 'custom', path: ['price'], message: 'FREE must not have a price' });
    }
  } else if (price_type && !price) {
    ctx.addIssue({ code: 'custom', path: ['price'], message: 'Price must be greater than 0' });
  }
}

function refineName(
  procedure: { template_id?: string | null; custom_name?: string | null },
  ctx: z.RefinementCtx,
) {
  if (!procedure.template_id && !procedure.custom_name) {
    ctx.addIssue({
      code: 'custom',
      path: ['custom_name'],
      message: 'A template or a custom name is required',
    });
  }
}

export const ProcedureSchema = z
  .object({
    id: UuidSchema,
    business_id: UuidSchema,
    template_id: UuidSchema.nullable(),
    custom_name: CustomNameSchema.nullable(),
    ...editable,
    price: MoneySchema.nullable(),
    status: ProcedureStatusSchema,
  })
  .superRefine(refinePrice)
  .superRefine(refineName);
export type Procedure = z.infer<typeof ProcedureSchema>;

/** The status is derived: a custom procedure waits for an admin, a template one is active. */
export const CreateProcedureSchema = z
  .strictObject({
    business_id: UuidSchema,
    template_id: UuidSchema.optional(),
    custom_name: CustomNameSchema.optional(),
    ...editable,
    buffer_after_min: editable.buffer_after_min.default(0),
    online_booking: editable.online_booking.default(true),
    price: MoneySchema.optional(),
  })
  .superRefine(refinePrice)
  .superRefine(refineName)
  .transform((procedure) => ({
    ...procedure,
    status: (procedure.template_id ? 'ACTIVE' : 'PENDING') as ProcedureStatus,
  }));
export type CreateProcedureInput = z.input<typeof CreateProcedureSchema>;

/** `price_type` and `price` are validated as a pair, so changing one requires sending both. */
export const UpdateProcedureSchema = z
  .strictObject({
    ...editable,
    custom_name: CustomNameSchema.nullable(),
    price: MoneySchema.nullable(),
    status: ProcedureStatusSchema.exclude(['PENDING']),
  })
  .partial()
  .superRefine((update, ctx) => {
    if (update.price !== undefined && !update.price_type) {
      ctx.addIssue({ code: 'custom', path: ['price_type'], message: 'Required with price' });
    }
  })
  .superRefine(refinePrice);
export type UpdateProcedureInput = z.input<typeof UpdateProcedureSchema>;

/** What clients see of a bookable procedure. */
export const PublicProcedureSchema = z.object({
  id: UuidSchema,
  template_id: UuidSchema.nullable(),
  custom_name: CustomNameSchema.nullable(),
  group_id: UuidSchema,
  duration_min: DurationSchema,
  price: MoneySchema.nullable(),
  price_type: PriceTypeSchema,
});
export type PublicProcedure = z.infer<typeof PublicProcedureSchema>;

export const ProcedureQuerySchema = PaginationSchema.extend({
  status: ProcedureStatusSchema.optional(),
  group_id: UuidSchema.optional(),
});
export type ProcedureQuery = z.infer<typeof ProcedureQuerySchema>;
