/** Calendar-date helpers working on local `YYYY-MM-DD` strings (no timezone surprises). */

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

export const todayISO = () => toISODate(new Date());

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** First day of the month `months` away from the month of `iso`. */
export function addMonths(iso: string, months: number): string {
  const d = parseISODate(iso);
  return toISODate(new Date(d.getFullYear(), d.getMonth() + months, 1));
}

export const startOfMonth = (iso: string) => addMonths(iso, 0);

export function startOfWeek(iso: string, weekStartsOn: 0 | 1 = 1): string {
  const d = parseISODate(iso);
  const diff = (d.getDay() - weekStartsOn + 7) % 7;
  return addDays(iso, -diff);
}

/** The 7 dates of the week containing `iso`. */
export function weekDays(iso: string, weekStartsOn: 0 | 1 = 1): string[] {
  const start = startOfWeek(iso, weekStartsOn);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** 6 weeks (42 days) covering the month of `iso`, including adjacent-month days. */
export function monthGrid(iso: string, weekStartsOn: 0 | 1 = 1): string[] {
  const start = startOfWeek(startOfMonth(iso), weekStartsOn);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export const isSameMonth = (a: string, b: string) => a.slice(0, 7) === b.slice(0, 7);
