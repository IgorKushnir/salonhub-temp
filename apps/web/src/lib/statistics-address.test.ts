import { describe, expect, it } from 'vitest';
import { readStatistics, writeStatistics } from './statistics-address';

const scope = { today: '2026-03-04', employees: [{ id: 'olha' }] };
const read = (search: string) => readStatistics(new URLSearchParams(search), scope);
const defaults = { view: 'month', date: '2026-03-04', employee_id: null, chart: 'revenue' };

describe('statistics address', () => {
  it('is the current month of everybody when empty', () => {
    expect(read('')).toEqual(defaults);
    expect(writeStatistics(read(''), scope)).toBe('');
  });

  it('keeps the chosen period, employee and chart', () => {
    const search = '?view=week&date=2026-01-15&employee_id=olha&chart=visits';
    expect(writeStatistics(read(search), scope)).toBe(search);
  });

  it('replaces what means nothing with the defaults', () => {
    expect(read('?view=year&date=2026-02-30&employee_id=nobody&chart=pie')).toEqual(defaults);
    expect(read('?date=9999-01-01')).toEqual(defaults);
  });
});
