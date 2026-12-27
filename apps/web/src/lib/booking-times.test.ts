import { describe, expect, it } from 'vitest';
import { at } from '@/test/booking';
import { groupTimes, isSameClock, monthPeriod } from './booking-times';

process.env.TZ = 'America/New_York';

describe('booking times', () => {
  it('asks for the dates of the month grid that can be booked', () => {
    expect(monthPeriod('2026-01-10', '2026-01-05', '2026-02-14')).toEqual({
      from: '2026-01-05',
      to: '2026-02-08',
    });
    expect(monthPeriod('2026-02-01', '2026-01-05', '2026-02-14')).toEqual({
      from: '2026-01-26',
      to: '2026-02-14',
    });
    expect(monthPeriod('2025-11-01', '2026-01-05', '2026-02-14')).toBeNull();
    expect(monthPeriod('2026-05-01', '2026-01-05', '2026-02-14')).toBeNull();
  });

  it('groups times by the clock of the business', () => {
    const times = ['10:00', '11:55', '12:00', '16:45', '17:00'].map((t) => at('2026-01-06', t));
    expect(
      groupTimes(times, 'Europe/Kyiv').map(({ part, slots }) => [part, slots.map((s) => s.label)]),
    ).toEqual([
      ['morning', ['10:00', '11:55']],
      ['day', ['12:00', '16:45']],
      ['evening', ['17:00']],
    ]);
  });

  it('knows zones with the same clock by any name', () => {
    const now = new Date('2026-01-05T08:00:00Z');
    expect(isSameClock('Europe/Kiev', 'Europe/Kyiv', now)).toBe(true);
    expect(isSameClock('America/New_York', 'Europe/Kyiv', now)).toBe(false);
    // The same time in winter only.
    expect(isSameClock('Africa/Cairo', 'Africa/Johannesburg', now)).toBe(false);
  });
});
