import { describe, expect, it } from 'vitest';
import { isFiltered, NO_FILTERS, readFilters, writeFilters } from './visit-filters';

const known = { procedures: ['p1', 'p2'], employees: ['e1', 'e2'] };
const read = (search: string) => readFilters(new URLSearchParams(search), known);

describe('filters of the visits in the address', () => {
  it('are the same after writing and reading', () => {
    const filters = {
      period: 'week',
      procedures: ['p1', 'p2'],
      employees: ['e2'],
      status: 'NO_SHOW',
      sort: 'price-asc',
    } as const;
    const search = writeFilters({ ...filters, procedures: ['p1', 'p2'], employees: ['e2'] });
    expect(search).toBe(
      '?period=week&procedure=p1&procedure=p2&employee=e2&status=NO_SHOW&sort=price-asc',
    );
    expect(read(search)).toEqual(filters);
  });

  it('leave the address clean by default', () => {
    expect(writeFilters(NO_FILTERS)).toBe('');
    expect(read('')).toEqual(NO_FILTERS);
  });

  it('ignore unknown values', () => {
    expect(read('?period=year&procedure=x&employee=x&status=LATE&sort=name&more=1')).toEqual(
      NO_FILTERS,
    );
  });

  it('do not count sorting as a filter', () => {
    expect(isFiltered({ ...NO_FILTERS, sort: 'client-asc' })).toBe(false);
    expect(isFiltered({ ...NO_FILTERS, period: 'today' })).toBe(true);
    expect(isFiltered({ ...NO_FILTERS, status: 'CANCELLED' })).toBe(true);
  });
});
