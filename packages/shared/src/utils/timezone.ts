/** Timezone conversions built on `Intl`, so they work in browsers, React Native and Node. */

/** Creating a formatter is slow, and the start times of one day need hundreds of conversions. */
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterOf(timezone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(timezone, formatter);
  }
  return formatter;
}

/** Milliseconds the zone is ahead of UTC at the given instant. */
function offsetAt(instant: number, timezone: string): number {
  const parts = formatterOf(timezone).formatToParts(instant);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const local = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return local - Math.floor(instant / 1000) * 1000;
}

/** `2026-01-05`, `10:00`, `Europe/Kyiv` → the instant `2026-01-05T08:00:00Z`. */
export function localTimeToInstant(date: string, time: string, timezone: string): Date {
  const local = Date.parse(`${date}T${time}:00Z`);
  // The second pass corrects the offset when the first guess falls across a clock change.
  const guess = local - offsetAt(local, timezone);
  return new Date(local - offsetAt(guess, timezone));
}

/** The instant `2026-01-05T08:00:00Z`, `Europe/Kyiv` → `{ date: '2026-01-05', time: '10:00' }`. */
export function instantToLocal(
  instant: Date | string,
  timezone: string,
): { date: string; time: string } {
  const at = new Date(instant).getTime();
  const local = new Date(at + offsetAt(at, timezone)).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

/** ISO weekday of a `YYYY-MM-DD` date: Monday is 1, Sunday is 7. */
export function isoWeekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
}
