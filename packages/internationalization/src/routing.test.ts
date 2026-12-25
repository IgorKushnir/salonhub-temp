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

  it('localizes the account pathnames', () => {
    expect(routing.pathnames['/login']).toEqual({ en: '/login', ua: '/vkhid' });
    expect(routing.pathnames['/profile']).toEqual({ en: '/profile', ua: '/profil' });
  });

  it('validates locales', () => {
    expect(isLocale('ua')).toBe(true);
    expect(isLocale('de')).toBe(false);
  });
});
