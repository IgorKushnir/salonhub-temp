import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { ID, NAME } from '../test/helpers';
import {
  CurrencySchema,
  DateSchema,
  DateTimeSchema,
  EmailSchema,
  formatMoney,
  GeoPointSchema,
  LocaleSchema,
  LocalizedNameSchema,
  localizeName,
  MoneySchema,
  PaginationSchema,
  PhoneSchema,
  SlugSchema,
  TimeSchema,
  TimezoneSchema,
  UuidSchema,
  WeekdaySchema,
} from './common';

const cases: [string, z.ZodType, unknown[], unknown[]][] = [
  ['uuid', UuidSchema, [ID], ['123', '']],
  ['phone', PhoneSchema, ['+380501234567'], ['0501234567', '12345', '+0501234567']],
  ['email', EmailSchema, ['anna@example.com'], ['anna', 'a@']],
  [
    'slug',
    SlugSchema,
    ['nails-by-anna', 'salon2'],
    ['Nails By Anna!', 'волосся', '-a', 'a--b', ''],
  ],
  [
    'datetime',
    DateTimeSchema,
    ['2026-05-04T07:00:00Z', '2026-05-04T07:00:00.000Z'],
    ['2026-05-04', '2026-05-04T07:00:00', '2026-05-04T07:00:00+03:00'],
  ],
  ['date', DateSchema, ['2026-02-28'], ['2026-02-30', '28.02.2026']],
  ['time', TimeSchema, ['00:00', '23:59'], ['24:00', '9:00', '09:60', '09:00:00']],
  ['weekday', WeekdaySchema, [1, 7], [0, 8]],
  ['timezone', TimezoneSchema, ['Europe/Kyiv', 'UTC'], ['Mars/Base', '+02:00', '']],
  [
    'geo point',
    GeoPointSchema,
    [{ lng: 30.5, lat: 50.4 }],
    [
      { lng: 30.5, lat: 120 },
      { lng: 181, lat: 0 },
    ],
  ],
  ['locale', LocaleSchema, ['en', 'ua'], ['de']],
  [
    'localized name',
    LocalizedNameSchema,
    [NAME],
    [{ en: 'Hair' }, { ...NAME, ua: ' ' }, { ...NAME, de: 'Haar' }],
  ],
  ['money', MoneySchema, [0, 80000], [-1, 10.5, '100', 2 ** 31]],
  ['currency', CurrencySchema, ['UAH'], ['USD']],
  [
    'pagination',
    PaginationSchema,
    [{}, { page: '2', page_size: '50' }],
    [{ page: 0 }, { page_size: 500 }],
  ],
];

describe('common primitives', () => {
  it.each(cases)('%s', (_name, schema, valid, invalid) => {
    for (const value of valid) expect(schema.safeParse(value).success, String(value)).toBe(true);
    for (const value of invalid) expect(schema.safeParse(value).success, String(value)).toBe(false);
  });

  it('lower-cases emails', () => {
    expect(EmailSchema.parse('Anna@Example.COM')).toBe('anna@example.com');
  });

  it('formats minor units', () => {
    expect(formatMoney(50000, 'UAH')).toBe('500.00 UAH');
  });

  it('falls back to Ukrainian names', () => {
    expect(localizeName(NAME, 'en')).toBe('Hair');
    expect(localizeName(NAME, 'de')).toBe('Волосся');
  });
});
