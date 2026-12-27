import { describe, expect, it } from 'vitest';
import { SaveDiscountsSchema } from './discount';

const uuid = '11111111-1111-4111-8111-111111111111';

describe('SaveDiscountsSchema', () => {
  it('accepts a valid list', () => {
    const result = SaveDiscountsSchema.safeParse({
      discounts: [
        { name: 'New clients', type: 'PERCENT', size: 20 },
        { name: 'Loyal', type: 'FIXED_AMOUNT', size: 20000 },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('accepts an empty list', () => {
    expect(SaveDiscountsSchema.safeParse({ discounts: [] }).success).toBe(true);
  });

  it.each([0, 101])('rejects a percent of %i', (size) => {
    const result = SaveDiscountsSchema.safeParse({
      discounts: [{ name: 'X', type: 'PERCENT', size }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects a fixed amount that is not positive', () => {
    const result = SaveDiscountsSchema.safeParse({
      discounts: [{ name: 'X', type: 'FIXED_AMOUNT', size: 0 }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects a fixed amount that is not an integer', () => {
    const result = SaveDiscountsSchema.safeParse({
      discounts: [{ name: 'X', type: 'FIXED_AMOUNT', size: 200.5 }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects an empty name', () => {
    const result = SaveDiscountsSchema.safeParse({
      discounts: [{ name: '   ', type: 'PERCENT', size: 10 }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects repeated names in one list', () => {
    const result = SaveDiscountsSchema.safeParse({
      discounts: [
        { name: 'Same', type: 'PERCENT', size: 10 },
        { name: 'Same', type: 'FIXED_AMOUNT', size: 500 },
      ],
    });
    expect(result.success).toBe(false);
  });

  it('rejects more than 50 rows', () => {
    const discounts = Array.from({ length: 51 }, (_, i) => ({
      name: `D${i}`,
      type: 'PERCENT' as const,
      size: 5,
    }));
    expect(SaveDiscountsSchema.safeParse({ discounts }).success).toBe(false);
  });

  it('does not accept ids or currency from the client', () => {
    // Unknown keys are stripped: the server decides the currency and the position.
    const result = SaveDiscountsSchema.parse({
      discounts: [{ id: uuid, currency: 'EUR', name: 'X', type: 'PERCENT', size: 5 }],
    });
    expect(result.discounts[0]).toEqual({ name: 'X', type: 'PERCENT', size: 5 });
  });
});
