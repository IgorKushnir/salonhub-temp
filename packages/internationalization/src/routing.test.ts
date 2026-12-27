import { describe, expect, it } from 'vitest';
import en from '../messages/en.json';
import ua from '../messages/ua.json';
import { isLocale, routing } from './index';

function keys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === 'object' && v !== null
      ? keys(v as Record<string, unknown>, `${prefix}${k}.`)
      : [`${prefix}${k}`],
  );
}

describe('internationalization', () => {
  it('has identical message keys for every locale', () => {
    expect(keys(ua).sort()).toEqual(keys(en).sort());
  });

  it('localizes the salons pathname', () => {
    const salons = routing.pathnames['/[city]/salons'];
    expect(salons).toEqual({ en: '/[city]/salons', ua: '/[city]/salony' });
  });

  it('localizes the public pathnames', () => {
    const { pathnames } = routing;
    expect(pathnames['/salons']).toEqual({ en: '/salons', ua: '/salony' });
    expect(pathnames['/salons/[category]'].ua).toBe('/salony/[category]');
    expect(pathnames['/[city]/salons/[category]'].ua).toBe('/[city]/salony/[category]');
    expect(pathnames['/business/[slug]']).toEqual({
      en: '/business/[slug]',
      ua: '/biznes/[slug]',
    });
    expect(pathnames['/business/[slug]/book/[procedure_id]']).toEqual({
      en: '/business/[slug]/book/[procedure_id]',
      ua: '/biznes/[slug]/zapys/[procedure_id]',
    });
  });

  it('localizes the account pathnames', () => {
    expect(routing.pathnames['/login']).toEqual({ en: '/login', ua: '/vkhid' });
    expect(routing.pathnames['/profile']).toEqual({ en: '/profile', ua: '/profil' });
  });

  it('localizes the business pathnames', () => {
    const { pathnames } = routing;
    const business = Object.entries(pathnames).filter(([name]) => name.startsWith('/businesses'));
    expect(business).toEqual([
      ['/businesses', { en: '/businesses', ua: '/biznesy' }],
      ['/businesses/new', { en: '/businesses/new', ua: '/biznesy/novyi' }],
      [
        '/businesses/[business_id]',
        { en: '/businesses/[business_id]', ua: '/biznesy/[business_id]' },
      ],
      [
        '/businesses/[business_id]/info',
        { en: '/businesses/[business_id]/info', ua: '/biznesy/[business_id]/dani' },
      ],
      [
        '/businesses/[business_id]/location',
        {
          en: '/businesses/[business_id]/location',
          ua: '/biznesy/[business_id]/roztashuvannia',
        },
      ],
      [
        '/businesses/[business_id]/working-hours',
        {
          en: '/businesses/[business_id]/working-hours',
          ua: '/biznesy/[business_id]/hodyny-roboty',
        },
      ],
      [
        '/businesses/[business_id]/procedures',
        { en: '/businesses/[business_id]/procedures', ua: '/biznesy/[business_id]/posluhy' },
      ],
      [
        '/businesses/[business_id]/procedures/new',
        {
          en: '/businesses/[business_id]/procedures/new',
          ua: '/biznesy/[business_id]/posluhy/nova',
        },
      ],
      [
        '/businesses/[business_id]/procedures/[procedure_id]',
        {
          en: '/businesses/[business_id]/procedures/[procedure_id]',
          ua: '/biznesy/[business_id]/posluhy/[procedure_id]',
        },
      ],
      [
        '/businesses/[business_id]/employees',
        { en: '/businesses/[business_id]/employees', ua: '/biznesy/[business_id]/pratsivnyky' },
      ],
      [
        '/businesses/[business_id]/employees/new',
        {
          en: '/businesses/[business_id]/employees/new',
          ua: '/biznesy/[business_id]/pratsivnyky/novyi',
        },
      ],
      [
        '/businesses/[business_id]/employees/[employee_id]',
        {
          en: '/businesses/[business_id]/employees/[employee_id]',
          ua: '/biznesy/[business_id]/pratsivnyky/[employee_id]',
        },
      ],
      [
        '/businesses/[business_id]/calendar',
        { en: '/businesses/[business_id]/calendar', ua: '/biznesy/[business_id]/kalendar' },
      ],
      [
        '/businesses/[business_id]/appointments',
        { en: '/businesses/[business_id]/appointments', ua: '/biznesy/[business_id]/vizyty' },
      ],
      [
        '/businesses/[business_id]/clients',
        { en: '/businesses/[business_id]/clients', ua: '/biznesy/[business_id]/kliienty' },
      ],
      [
        '/businesses/[business_id]/clients/new',
        {
          en: '/businesses/[business_id]/clients/new',
          ua: '/biznesy/[business_id]/kliienty/novyi',
        },
      ],
      [
        '/businesses/[business_id]/clients/[client_id]',
        {
          en: '/businesses/[business_id]/clients/[client_id]',
          ua: '/biznesy/[business_id]/kliienty/[client_id]',
        },
      ],
      [
        '/businesses/[business_id]/clients/[client_id]/edit',
        {
          en: '/businesses/[business_id]/clients/[client_id]/edit',
          ua: '/biznesy/[business_id]/kliienty/[client_id]/redahuvannia',
        },
      ],
      [
        '/businesses/[business_id]/discounts',
        {
          en: '/businesses/[business_id]/discounts',
          ua: '/biznesy/[business_id]/znyzhky',
        },
      ],
      [
        '/businesses/[business_id]/appointment-reminders',
        {
          en: '/businesses/[business_id]/appointment-reminders',
          ua: '/biznesy/[business_id]/nahadyvannia-pro-vizyt',
        },
      ],
      [
        '/businesses/[business_id]/reviews',
        {
          en: '/businesses/[business_id]/reviews',
          ua: '/biznesy/[business_id]/vidhuky',
        },
      ],
      [
        '/businesses/[business_id]/statistics',
        {
          en: '/businesses/[business_id]/statistics',
          ua: '/biznesy/[business_id]/statystyka',
        },
      ],
      [
        '/businesses/[business_id]/booking-settings',
        {
          en: '/businesses/[business_id]/booking-settings',
          ua: '/biznesy/[business_id]/nalashtuvannia-zapysu',
        },
      ],
    ]);
    expect(pathnames['/invite/[token]']).toEqual({
      en: '/invite/[token]',
      ua: '/zaproshennia/[token]',
    });
  });

  it('localizes the admin pathnames', () => {
    const admin = Object.entries(routing.pathnames).filter(([name]) => name.startsWith('/admin'));
    expect(admin).toEqual([
      ['/admin', '/admin'],
      [
        '/admin/businesses/[business_id]',
        { en: '/admin/businesses/[business_id]', ua: '/admin/biznesy/[business_id]' },
      ],
      ['/admin/suggestions', { en: '/admin/suggestions', ua: '/admin/propozytsii' }],
      ['/admin/admins', { en: '/admin/admins', ua: '/admin/administratory' }],
      ['/admin/invite/[token]', { en: '/admin/invite/[token]', ua: '/admin/zaproshennia/[token]' }],
    ]);
  });

  it('uses Ukrainian by default', () => {
    expect(routing.defaultLocale).toBe('ua');
  });

  it('validates locales', () => {
    expect(isLocale('ua')).toBe(true);
    expect(isLocale('de')).toBe(false);
  });
});
