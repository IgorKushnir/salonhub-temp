import { describe, expect, it } from 'vitest';
import {
  formatDateMask,
  formatPhone,
  isCompletePhone,
  isoToDateText,
  nationalPhoneDigits,
  parseDateText,
  parseNumberText,
  sanitizeNumberText,
} from './mask';

describe('phone mask', () => {
  it('formats progressively', () => {
    expect(formatPhone('')).toBe('');
    expect(formatPhone('0')).toBe('+38 (0');
    expect(formatPhone('067')).toBe('+38 (067');
    expect(formatPhone('0671')).toBe('+38 (067) 1');
    expect(formatPhone('067123')).toBe('+38 (067) 123');
    expect(formatPhone('06712345')).toBe('+38 (067) 123 45');
    expect(formatPhone('0671234567')).toBe('+38 (067) 123 45 67');
  });

  it('extracts national digits from typed, formatted and pasted input', () => {
    expect(nationalPhoneDigits('+38 (067) 1')).toBe('0671');
    expect(nationalPhoneDigits('+380671234567')).toBe('0671234567');
    expect(nationalPhoneDigits('380671234567')).toBe('0671234567');
    expect(nationalPhoneDigits('0671234567999')).toBe('0671234567');
    expect(nationalPhoneDigits('abc')).toBe('');
  });

  it('knows complete numbers', () => {
    expect(isCompletePhone('+380671234567')).toBe(true);
    expect(isCompletePhone('+38067')).toBe(false);
  });
});

describe('date mask', () => {
  it('formats digits as DD/MM/YYYY', () => {
    expect(formatDateMask('3')).toBe('3');
    expect(formatDateMask('311')).toBe('31/1');
    expect(formatDateMask('31122026')).toBe('31/12/2026');
    expect(formatDateMask('31/12/20269999')).toBe('31/12/2026');
  });

  it('parses valid dates to ISO and rejects impossible or incomplete ones', () => {
    expect(parseDateText('31/12/2026')).toBe('2026-12-31');
    expect(parseDateText('29/02/2024')).toBe('2024-02-29');
    expect(parseDateText('29/02/2026')).toBeNull();
    expect(parseDateText('32/01/2026')).toBeNull();
    expect(parseDateText('31/12/20')).toBeNull();
  });

  it('respects min and max', () => {
    expect(parseDateText('01/01/2026', '2026-06-01')).toBeNull();
    expect(parseDateText('01/07/2026', '2026-06-01', '2026-12-31')).toBe('2026-07-01');
    expect(parseDateText('01/01/2027', undefined, '2026-12-31')).toBeNull();
  });

  it('converts ISO back to text', () => {
    expect(isoToDateText('2026-12-31')).toBe('31/12/2026');
    expect(isoToDateText('')).toBe('');
  });
});

describe('number text', () => {
  it('keeps integers digits-only', () => {
    expect(sanitizeNumberText('12a3.4')).toBe('1234');
  });

  it('allows one decimal point with a limited fraction and accepts a comma', () => {
    expect(sanitizeNumberText('12,345', { decimals: 2 })).toBe('12.34');
    expect(sanitizeNumberText('1.2.3', { decimals: 2 })).toBe('1.23');
    expect(sanitizeNumberText('5.', { decimals: 2 })).toBe('5.');
  });

  it('allows a leading minus only when negatives are allowed', () => {
    expect(sanitizeNumberText('-5')).toBe('5');
    expect(sanitizeNumberText('-5', { allowNegative: true })).toBe('-5');
    expect(sanitizeNumberText('5-', { allowNegative: true })).toBe('5');
  });

  it('parses to number or null', () => {
    expect(parseNumberText('12.5')).toBe(12.5);
    expect(parseNumberText('')).toBeNull();
    expect(parseNumberText('-')).toBeNull();
    expect(parseNumberText('0')).toBe(0);
  });
});
