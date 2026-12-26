import { describe, expect, it } from 'vitest';
import { formatMinutes, toMinutes } from './time';

describe('time helpers', () => {
  it('converts between HH:mm and minutes', () => {
    expect(toMinutes('09:30')).toBe(570);
    expect(formatMinutes(570)).toBe('09:30');
    expect(formatMinutes(0)).toBe('00:00');
  });
});
