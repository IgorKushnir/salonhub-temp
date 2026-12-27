import { z } from 'zod';
import { MAX_INT, textSchema } from './common';

export const DISCOUNT_TYPES = ['PERCENT', 'FIXED_AMOUNT'] as const;
export const DiscountTypeSchema = z.enum(DISCOUNT_TYPES);
export type DiscountType = z.infer<typeof DiscountTypeSchema>;

export const MAX_DISCOUNTS = 50;
export const MAX_PERCENT = 100;
/** The message of a repeated name; the web app maps it to a translated text. */
export const DUPLICATE_NAME_MESSAGE = 'Names must be unique';

/** One row of the list as the owner edits it. `size` is a percent, or minor units for `FIXED_AMOUNT`. */
export const DiscountItemSchema = z
  .object({
    name: textSchema(80),
    type: DiscountTypeSchema,
    size: z.int().min(1).max(MAX_INT),
  })
  .superRefine((item, ctx) => {
    if (item.type === 'PERCENT' && item.size > MAX_PERCENT) {
      ctx.addIssue({
        code: 'custom',
        path: ['size'],
        message: `A percent discount is at most ${MAX_PERCENT}`,
      });
    }
  });
export type DiscountItem = z.infer<typeof DiscountItemSchema>;

/** The whole list, saved at once. Names are unique within the list. */
export const SaveDiscountsSchema = z
  .object({
    discounts: z.array(DiscountItemSchema).max(MAX_DISCOUNTS),
  })
  .superRefine((list, ctx) => {
    const seen = new Set<string>();
    list.discounts.forEach((item, index) => {
      if (seen.has(item.name)) {
        ctx.addIssue({
          code: 'custom',
          path: ['discounts', index, 'name'],
          message: DUPLICATE_NAME_MESSAGE,
        });
      }
      seen.add(item.name);
    });
  });
export type SaveDiscountsInput = z.infer<typeof SaveDiscountsSchema>;

/** A saved discount as the API returns it. */
export const DiscountSchema = DiscountItemSchema.safeExtend({
  id: z.uuid(),
  currency: z.string().length(3).nullable(),
  position: z.int().min(0),
});
export type Discount = z.infer<typeof DiscountSchema>;

export const DiscountListSchema = z.array(DiscountSchema);
