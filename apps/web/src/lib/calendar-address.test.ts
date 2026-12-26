import { describe, expect, it } from 'vitest';
import { defaultEmployee, readCalendar, writeCalendar } from './calendar-address';

const scope = { today: '2026-12-31', employees: [{ id: 'e1' }, { id: 'e2' }] };
const read = (search: string, employees = scope.employees) =>
  readCalendar(new URLSearchParams(search), { ...scope, employees });
const DEFAULTS = { view: 'day', date: '2026-12-31', employee_id: null };

describe('the address of the calendar', () => {
  it('is the same after writing and reading', () => {
    const address = { view: 'week', date: '2026-12-24', employee_id: 'e2' } as const;
    const search = writeCalendar(address, scope);
    expect(search).toBe('?view=week&date=2026-12-24&employee_id=e2');
    expect(read(search)).toEqual(address);
  });

  it('leaves the defaults out', () => {
    expect(writeCalendar({ view: 'day', date: scope.today, employee_id: null }, scope)).toBe('');
    expect(read('')).toEqual(DEFAULTS);
  });

  it.each([
    '?view=month',
    '?date=2026-02-31',
    '?date=today',
    '?date=9999-12-31',
    '?employee_id=other',
    '?view=&date=&employee_id=',
  ])('replaces unknown values: %s', (search) => {
    expect(read(search)).toEqual(DEFAULTS);
  });

  it('ignores an employee who may not be chosen', () => {
    expect(read('?employee_id=e1', [])).toEqual(DEFAULTS);
    const address = { view: 'day', date: scope.today, employee_id: 'e1' } as const;
    expect(writeCalendar(address, { ...scope, employees: [] })).toBe('');
  });
});

describe('defaultEmployee', () => {
  const inactive = { id: 'a', is_active: false, procedure_ids: ['p'] };
  const receptionist = { id: 'b', is_active: true, procedure_ids: [] };
  const performer = { id: 'c', is_active: true, procedure_ids: ['p'] };
  it('is the first active one who performs a procedure, or else the first', () => {
    expect(defaultEmployee([inactive, receptionist, performer])).toBe(performer);
    expect(defaultEmployee([inactive, receptionist])).toBe(inactive);
    expect(defaultEmployee([])).toBeUndefined();
  });
});
