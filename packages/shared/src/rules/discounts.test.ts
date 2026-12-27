import { describe, expect, it } from 'vitest';
import { discountAmount } from './discounts';

describe('discountAmount', () => {
  it('takes a percent of the price', () => {
    expect(discountAmount({ type: 'PERCENT', size: 20 }, 80000)).toBe(16000);
  });

  it('rounds a percent half up in minor units', () => {
    expect(discountAmount({ type: 'PERCENT', size: 50 }, 3)).toBe(2);
    expect(discountAmount({ type: 'PERCENT', size: 15 }, 1)).toBe(0);
    expect(discountAmount({ type: 'PERCENT', size: 33 }, 100)).toBe(33);
  });

  it('takes a fixed amount', () => {
    expect(discountAmount({ type: 'FIXED_AMOUNT', size: 20000 }, 80000)).toBe(20000);
  });

  it('never takes more than the price for a fixed amount', () => {
    expect(discountAmount({ type: 'FIXED_AMOUNT', size: 90000 }, 80000)).toBe(80000);
  });

  it('takes nothing for a price of zero', () => {
    expect(discountAmount({ type: 'PERCENT', size: 100 }, 0)).toBe(0);
  });
});
