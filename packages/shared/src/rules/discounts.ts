import type { DiscountType } from '../schemas/discount';

/**
 * The amount a discount takes off a price, in minor units. Integer arithmetic only: a percent is
 * rounded half up, and a fixed amount is never larger than the price.
 */
export function discountAmount(
  discount: { type: DiscountType; size: number },
  priceMinor: number,
): number {
  if (discount.type === 'FIXED_AMOUNT') return Math.min(discount.size, priceMinor);
  return Math.floor((priceMinor * discount.size + 50) / 100);
}
