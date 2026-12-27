import { z } from 'zod';
import { CatalogNodeSchema } from './catalog';
import { MAX_INT, MoneySchema, textSchema, uniqueIdsSchema, UuidSchema } from './common';
import { MAX_PROCEDURE_IMAGES, PublicImageSchema } from './media';
import { toMinorUnits } from '../utils/money';

export const PRICE_TYPES = ['FIXED', 'FROM', 'FREE'] as const;
export const PriceTypeSchema = z.enum(PRICE_TYPES);
export type PriceType = z.infer<typeof PriceTypeSchema>;

export const PROCEDURE_STATUSES = ['ACTIVE', 'INACTIVE'] as const;
export const ProcedureStatusSchema = z.enum(PROCEDURE_STATUSES);
export type ProcedureStatus = z.infer<typeof ProcedureStatusSchema>;

export const DurationSchema = z.int().positive().max(1440);
export const BufferSchema = z.int().min(0).max(1440);

const editable = {
  group_id: UuidSchema,
  /** Typed by the business, the same in every language. */
  name: textSchema(120),
  duration_min: DurationSchema,
  buffer_after_min: BufferSchema,
  price_type: PriceTypeSchema,
  online_booking: z.boolean(),
};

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

const procedure = z.object({
  id: UuidSchema,
  business_id: UuidSchema,
  ...editable,
  price: MoneySchema.nullable(),
  status: ProcedureStatusSchema,
});

export const ProcedureSchema = procedure.superRefine(refinePrice);
export type Procedure = z.infer<typeof ProcedureSchema>;

/**
 * What the staff of a business see. The names come with the procedure, because the catalog leaves
 * out categories and groups that are no longer offered.
 */
export const StaffProcedureSchema = procedure
  .extend({
    category: CatalogNodeSchema,
    group: CatalogNodeSchema,
    employee_ids: z.array(UuidSchema),
  })
  .superRefine(refinePrice);
export type StaffProcedure = z.infer<typeof StaffProcedureSchema>;

/** The business comes from the address of the request. A new procedure is active. */
export const CreateProcedureSchema = z
  .strictObject({
    ...editable,
    buffer_after_min: editable.buffer_after_min.default(0),
    online_booking: editable.online_booking.default(true),
    price: MoneySchema.optional(),
    /** Everyone who performs it. */
    employee_ids: uniqueIdsSchema.optional(),
  })
  .superRefine(refinePrice);
export type CreateProcedureInput = z.input<typeof CreateProcedureSchema>;
export type CreateProcedureOutput = z.output<typeof CreateProcedureSchema>;

/** `price_type` and `price` are validated as a pair, so changing one requires sending both. */
export const UpdateProcedureSchema = z
  .strictObject({
    ...editable,
    price: MoneySchema.nullable(),
    status: ProcedureStatusSchema,
    /** Replaces the whole set. */
    employee_ids: uniqueIdsSchema,
  })
  .partial()
  .superRefine((update, ctx) => {
    if (update.price !== undefined && !update.price_type) {
      ctx.addIssue({ code: 'custom', path: ['price_type'], message: 'Required with price' });
    }
  })
  .superRefine(refinePrice);
export type UpdateProcedureInput = z.input<typeof UpdateProcedureSchema>;
export type UpdateProcedureOutput = z.output<typeof UpdateProcedureSchema>;

/** The procedure pages: the price is typed in major units and becomes minor ones. */
export const ProcedureFormSchema = z
  .strictObject({
    ...editable,
    category_id: UuidSchema,
    duration_min: z.int().nullable().pipe(DurationSchema) as z.ZodType<number, number | null>,
    price: z
      .number()
      .min(0)
      .max(MAX_INT / 100)
      .nullable()
      .transform((price) => (price === null ? null : toMinorUnits(price))),
    status: ProcedureStatusSchema,
    employee_ids: uniqueIdsSchema,
  })
  .refine(({ price_type, price }) => price_type === 'FREE' || Boolean(price), {
    path: ['price'],
    // Also when other fields have errors, so that the form shows all of them at once.
    when: () => true,
  })
  // The category follows from the group, so it is not sent. A price typed before "free" was chosen
  // is not an error, because its field is no longer shown.
  .transform(({ category_id, ...input }) => {
    void category_id;
    return input.price_type === 'FREE' ? { ...input, price: null } : input;
  });
export type ProcedureFormInput = z.input<typeof ProcedureFormSchema>;
export type ProcedureFormOutput = z.output<typeof ProcedureFormSchema>;

/** What clients see of an active procedure. */
export const PublicProcedureSchema = procedure
  .pick({ id: true, name: true, duration_min: true, price: true, price_type: true })
  .extend({
    category: CatalogNodeSchema,
    group: CatalogNodeSchema,
    images: z.array(PublicImageSchema).max(MAX_PROCEDURE_IMAGES),
    /** Offered online and performed by somebody who can be booked. */
    is_bookable: z.boolean(),
  });
export type PublicProcedure = z.infer<typeof PublicProcedureSchema>;
