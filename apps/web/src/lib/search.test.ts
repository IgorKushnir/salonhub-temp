import { routing } from '@salonhub/internationalization';
import { describe, expect, it } from 'vitest';
import { parseSearch, type Search, searchHref } from './search';

/** The localized address, by the routes that the app uses. */
function address(locale: 'en' | 'ua', search: Search) {
  const { pathname, params, query } = searchHref(search) as {
    pathname: '/salons';
    params?: Record<string, string>;
    query?: Record<string, string>;
  };
  const path = routing.pathnames[pathname][locale].replace(
    /\[(\w+)\]/g,
    (_, name: string) => params![name]!,
  );
  return `/${locale}${path}${query ? `?${new URLSearchParams(query).toString()}` : ''}`;
}

const paths: [Search, string, string][] = [
  [{}, '/en/salons', '/ua/salony'],
  [{ category: 'nails' }, '/en/salons/nails', '/ua/salony/nails'],
  [{ city: 'kyiv' }, '/en/kyiv/salons', '/ua/kyiv/salony'],
  [{ city: 'kyiv', category: 'nails' }, '/en/kyiv/salons/nails', '/ua/kyiv/salony/nails'],
];

describe('searchHref', () => {
  it.each(paths)('has a readable address in both languages: %o', (search, en, ua) => {
    expect(address('en', search)).toBe(en);
    expect(address('ua', search)).toBe(ua);
    const query = '?q=nail+art&sort=new&page=3';
    const filters = { q: ' nail art ', sort: 'new', page: 3 } as const;
    expect(address('en', { ...search, ...filters })).toBe(en + query);
    expect(address('ua', { ...search, ...filters })).toBe(ua + query);
  });

  it('knows districts only with a city', () => {
    expect(searchHref({ city: 'kyiv', district: 'pecherskyi' })).toMatchObject({
      query: { district: 'pecherskyi' },
    });
    expect(searchHref({ category: 'nails', district: 'pecherskyi' })).not.toHaveProperty('query');
  });

  it('leaves out what is not set', () => {
    expect(searchHref({ q: '  ', page: 1, sort: undefined })).toEqual({ pathname: '/salons' });
  });
});

describe('parseSearch', () => {
  const parse = (query: string, city?: string) => parseSearch(new URLSearchParams(query), { city });

  it('reads what searchHref writes', () => {
    const filters = { q: 'манікюр', district: 'pecherskyi', sort: 'new', page: 2 } as const;
    const { query } = searchHref({ city: 'kyiv', ...filters }) as { query: Record<string, string> };
    expect(parse(new URLSearchParams(query).toString(), 'kyiv')).toEqual(filters);
  });

  it.each([
    '',
    'sort=popular',
    'sort=cheap',
    'page=0',
    'page=1',
    'page=-2',
    'page=2.5',
    'page=two',
    'page=99999999999999999999',
    'q=',
    'q=a',
    `q=${'a'.repeat(101)}`,
    'district=pecherskyi',
    'other=1',
  ])('ignores %s', (query) => {
    expect(parse(query)).toEqual({});
  });

  it('ignores a district that cannot be a slug', () => {
    expect(parse('district=..%2F', 'kyiv')).toEqual({});
  });
});

it('lists every results page in both languages', () => {
  expect(
    Object.keys(routing.pathnames)
      .filter((path) => path.includes('salons'))
      .sort(),
  ).toEqual(['/[city]/salons', '/[city]/salons/[category]', '/salons', '/salons/[category]']);
});
