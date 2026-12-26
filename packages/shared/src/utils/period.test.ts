import { afterEach, describe, expect, it } from 'vitest';
import { type Period, periodRange } from './period';
import { instantToLocal } from './timezone';

const range = (period: Period, now: string) => {
  const { from, to } = periodRange(period, 'Europe/Kyiv', new Date(now));
  const local = (instant?: string) => {
    if (!instant) return undefined;
    const { date, time } = instantToLocal(instant, 'Europe/Kyiv');
    return `${date} ${time}`;
  };
  return [local(from), local(to)];
};

describe.each(['UTC', 'America/New_York', 'Asia/Tokyo'])(
  'periodRange in a browser in %s',
  (zone) => {
    const before = process.env.TZ;
    afterEach(() => {
      process.env.TZ = before;
    });

    it.each<[Period, string, (string | undefined)[]]>([
      ['all', '2026-01-07T10:00:00Z', [undefined, undefined]],
      ['today', '2026-01-07T10:00:00Z', ['2026-01-07 00:00', '2026-01-08 00:00']],
      // Already the next day in Kyiv.
      ['today', '2026-01-07T22:30:00Z', ['2026-01-08 00:00', '2026-01-09 00:00']],
      ['tomorrow', '2026-01-07T10:00:00Z', ['2026-01-08 00:00', '2026-01-09 00:00']],
      ['tomorrow', '2026-01-31T10:00:00Z', ['2026-02-01 00:00', '2026-02-02 00:00']],
      ['week', '2026-01-07T10:00:00Z', ['2026-01-05 00:00', '2026-01-12 00:00']],
      // A Sunday belongs to the week that began on Monday.
      ['week', '2026-01-11T10:00:00Z', ['2026-01-05 00:00', '2026-01-12 00:00']],
      ['month', '2026-01-31T10:00:00Z', ['2026-01-01 00:00', '2026-02-01 00:00']],
      ['month', '2026-12-05T10:00:00Z', ['2026-12-01 00:00', '2027-01-01 00:00']],
      // The clock changes in this week.
      ['week', '2026-03-28T10:00:00Z', ['2026-03-23 00:00', '2026-03-30 00:00']],
    ])('%s at %s', (period, now, expected) => {
      process.env.TZ = zone;
      expect(range(period, now)).toEqual(expected);
    });
  },
);
