import { describe, expect, it } from 'vitest';
import { fromMinorUnits, toMinorUnits } from './money';

describe('minor units', () => {
  it.each([
    [0, 0],
    [0.29, 29],
    [1.005, 100],
    [1000.1, 100010],
    [1000.5, 100050],
    [21474836.47, 2147483647],
  ])('%d is %d', (major, minor) => {
    expect(toMinorUnits(major)).toBe(minor);
  });

  it('comes back unchanged', () => {
    for (const minor of [1, 29, 100010, 100050, 2147483647]) {
      expect(toMinorUnits(fromMinorUnits(minor))).toBe(minor);
    }
  });
});
