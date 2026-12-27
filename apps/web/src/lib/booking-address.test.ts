import { describe, expect, it } from 'vitest';
import { iryna, olha } from '@/test/booking';
import { readBooking, writeBooking } from './booking-address';

const starts_at = '2026-01-06T08:00:00.000Z';
const read = (query: string, employees = [olha, iryna]) =>
  readBooking(new URLSearchParams(query), employees);
const EMPTY = { employee_id: null, starts_at: null, is_contacts: false };

describe('the address of the booking page', () => {
  it('keeps the whole choice', () => {
    const choice = { employee_id: iryna.id, starts_at, is_contacts: true };
    const query = writeBooking(choice);
    expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
      employee: iryna.id,
      starts_at,
      step: 'contacts',
    });
    expect(read(query)).toEqual(choice);
    expect(writeBooking(EMPTY)).toBe('');
    // There is nothing to continue with.
    expect(writeBooking({ ...choice, starts_at: null })).toBe(`?employee=${iryna.id}`);
  });

  it('ignores values that mean nothing', () => {
    expect(read('')).toEqual(EMPTY);
    expect(read(`employee=x&starts_at=${starts_at}&step=contacts`)).toEqual(EMPTY);
    expect(read(`starts_at=${starts_at}&step=contacts`)).toEqual(EMPTY);
    for (const time of ['tomorrow', '2026-13-01T08:00:00Z', '2026-01-06', '']) {
      expect(read(`employee=${olha.id}&starts_at=${time}&step=contacts`)).toEqual({
        ...EMPTY,
        employee_id: olha.id,
      });
    }
    expect(read(`employee=${olha.id}&starts_at=${starts_at}&step=x`).is_contacts).toBe(false);
  });

  it('chooses the only employee', () => {
    expect(read('', [olha]).employee_id).toBe(olha.id);
    expect(read(`starts_at=${starts_at}`, [olha]).starts_at).toBe(starts_at);
    // The time was chosen for somebody else.
    expect(read(`employee=${iryna.id}&starts_at=${starts_at}`, [olha])).toEqual({
      ...EMPTY,
      employee_id: olha.id,
    });
  });
});
