import { describe, expect, it } from 'vitest';
import { niceScale } from './chart';

describe('niceScale', () => {
  it('falls back to 0–4 for empty or zero data', () => {
    expect(niceScale(0)).toEqual({ max: 4, step: 1, ticks: [0, 1, 2, 3, 4] });
    expect(niceScale(-5).max).toBe(4);
  });

  it('rounds up to a 1/2/5 step', () => {
    expect(niceScale(4).ticks).toEqual([0, 1, 2, 3, 4]);
    expect(niceScale(9).ticks).toEqual([0, 5, 10]);
    expect(niceScale(7).ticks).toEqual([0, 2, 4, 6, 8]);
    expect(niceScale(1000).ticks).toEqual([0, 500, 1000]);
    expect(niceScale(1300).max).toBe(1500);
  });

  it('always covers the maximum', () => {
    for (const v of [0.3, 1, 7, 13, 99, 250, 4321]) expect(niceScale(v).max).toBeGreaterThanOrEqual(v);
  });

  it('keeps whole-number steps for counts', () => {
    expect(niceScale(1, true).ticks.every(Number.isInteger)).toBe(true);
    expect(niceScale(3, true).step).toBe(1);
  });
});
