import { describe, expect, it } from 'vitest';
import { instantToLocal } from './timezone';

describe('instantToLocal', () => {
  it('gives the date and time of the zone', () => {
    const instant = '2026-01-07T22:30:00Z';
    expect(instantToLocal(instant, 'Europe/Kyiv')).toEqual({ date: '2026-01-08', time: '00:30' });
    expect(instantToLocal(new Date(instant), 'America/New_York')).toEqual({
      date: '2026-01-07',
      time: '17:30',
    });
  });
  it('follows the clock changes', () => {
    expect(instantToLocal('2026-10-25T00:30:00Z', 'Europe/Kyiv').time).toBe('03:30');
    expect(instantToLocal('2026-10-25T01:30:00Z', 'Europe/Kyiv').time).toBe('03:30');
    expect(instantToLocal('2026-03-29T01:00:00Z', 'Europe/Kyiv').time).toBe('04:00');
  });
});
