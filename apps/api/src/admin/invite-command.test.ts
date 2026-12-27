import { describe, expect, it } from 'vitest';
import { parseArguments, UsageError } from './invite-command';

const SITE = 'https://salonhub.example';

describe('arguments of admin:invite', () => {
  it('makes a link to the localized page', () => {
    const { email, link } = parseArguments(['Anna@Example.com'], SITE);
    expect(email).toBe('anna@example.com');
    expect(link('abc')).toBe(`${SITE}/ua/admin/zaproshennia/abc`);
    expect(parseArguments(['a@b.co', 'en'], `${SITE}/`).link('abc')).toBe(
      `${SITE}/en/admin/invite/abc`,
    );
  });

  it.each([
    ['no email', []],
    ['a wrong email', ['anna']],
    ['an unknown language', ['a@b.co', 'de']],
    ['too many arguments', ['a@b.co', 'en', 'c@d.co']],
  ])('refuses %s', (_, args) => {
    expect(() => parseArguments(args, SITE)).toThrow(UsageError);
  });

  it.each(['', 'salonhub'])('refuses the site address "%s"', (site) => {
    expect(() => parseArguments(['a@b.co'], site)).toThrow('NEXT_PUBLIC_SITE_URL');
  });
});
