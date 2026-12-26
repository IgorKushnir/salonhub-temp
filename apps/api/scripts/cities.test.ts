import { describe, expect, it } from 'vitest';
import { buildCities, formatCities, type GeoPlace, type RegisterRow } from './cities.ts';
import { readGeoNames } from './geonames.ts';

const pad = (value: number, size: number) => String(value).padStart(size, '0');
/** Code of place `place` in community `community` of district `district` of a region. */
const code = (region: number, district = 0, community = 0, place = 0) =>
  `UA${pad(region, 2)}${pad(district, 2)}${pad(community, 3)}${pad(place, 3)}0000000`;

const unit = (category: string, name: string, ...codes: string[]): RegisterRow => ({
  codes,
  category,
  name,
});
const KYIV = code(32);
const LVIV = code(46);
const frame = [
  unit('K', 'Київ', code(80)),
  unit('O', 'Київська', KYIV),
  unit('P', 'Броварський', KYIV, code(32, 6)),
  unit('H', 'Броварська ', KYIV, code(32, 6), code(32, 6, 1)),
  unit('H', 'Калитянська', KYIV, code(32, 6), code(32, 6, 2)),
  unit('P', 'Бучанський', KYIV, code(32, 8)),
  unit('H', 'Бучанська', KYIV, code(32, 8), code(32, 8, 1)),
  unit('O', 'Львівська', LVIV),
  unit('P', 'Стрийський', LVIV, code(46, 10)),
  unit('H', 'Стрийська', LVIV, code(46, 10), code(46, 10, 1)),
];
const place = (
  category: string,
  name: string,
  region: number,
  district: number,
  community: number,
  number: number,
) =>
  unit(
    category,
    name,
    code(region),
    code(region, district),
    code(region, district, community),
    code(region, district, community, number),
  );
const geoPlace = (name: string, values: Partial<GeoPlace> = {}): GeoPlace => ({
  names: [name],
  isStation: false,
  region: '13',
  districts: ['brovarskyi'],
  communities: ['brovarska'],
  feature: 'PPL',
  center: { lng: 30.79, lat: 50.51 },
  population: 0,
  ...values,
});
const build = (
  places: RegisterRow[],
  geo: GeoPlace[] = [],
  previous: { katottg_code: string; slug: string }[] = [],
  overrides = {},
) => buildCities({ register: [...frame, ...places], geo, overrides, previous });
const slugs = (rows: { slug: string }[]) => rows.map((row) => row.slug);

describe('city list', () => {
  it('takes cities and settlements, not villages', () => {
    const rows = build([
      place('M', 'Бровари', 32, 6, 1, 1),
      place('X', 'Калита', 32, 6, 2, 1),
      place('C', 'Княжичі', 32, 6, 1, 2),
    ]);
    expect(slugs(rows)).toEqual(['brovary', 'kalyta', 'kyiv']);
    expect(rows[0]).toMatchObject({
      name: { en: 'Brovary', ua: 'Бровари' },
      region: { en: 'Kyiv region', ua: 'Київська область' },
      center: null,
    });
  });

  it('names the region, district, community or number that tells places apart', () => {
    const rows = build([
      place('X', 'Мирне', 32, 6, 1, 5),
      place('X', 'Мирне', 32, 6, 2, 5),
      place('X', 'Мирне', 32, 6, 2, 6),
      place('X', 'Мирне', 32, 8, 1, 5),
      place('X', 'Мирне', 46, 10, 1, 5),
    ]).slice(0, 5);
    expect(rows.map((row) => [row.slug, row.region.en])).toEqual([
      ['myrne-kyiv-brovarskyi-brovarska', 'Kyiv region, Brovarska community'],
      [
        'myrne-kyiv-brovarskyi-kalytianska-005',
        'Kyiv region, Kalytianska community, settlement 005',
      ],
      [
        'myrne-kyiv-brovarskyi-kalytianska-006',
        'Kyiv region, Kalytianska community, settlement 006',
      ],
      ['myrne-kyiv-buchanskyi', 'Kyiv region, Buchanskyi district'],
      ['myrne-lviv', 'Lviv region'],
    ]);
  });

  it('gives the plain slug to the only city with a name', () => {
    const rows = build([place('X', 'Стрий', 32, 6, 1, 5), place('M', 'Стрий', 46, 10, 1, 1)]);
    expect(slugs(rows)).toEqual(['stryi-kyiv', 'stryi', 'kyiv']);
  });

  it('never changes a slug when a place with the same name is added', () => {
    const before = build([place('X', 'Мирне', 46, 10, 1, 5)]);
    expect(slugs(before)).toEqual(['myrne', 'kyiv']);
    const more = [place('X', 'Мирне', 46, 10, 1, 5), place('M', 'Мирне', 32, 6, 1, 1)];
    expect(slugs(build(more, [], before))).toEqual(['myrne-kyiv', 'myrne', 'kyiv']);
  });

  it('gives the same file for the same input', () => {
    const input = [place('X', 'Мирне', 46, 10, 1, 5), place('X', 'Мирне', 32, 6, 1, 5)];
    const first = build(input);
    expect(formatCities(build(input, [], first))).toBe(formatCities(first));
    expect(formatCities(build([...input].reverse()))).toBe(formatCities(first));
  });
});

describe('centers', () => {
  const center = (places: RegisterRow[], geo: GeoPlace[], overrides = {}) =>
    build(places, geo, [], overrides)[0]!.center;
  const point = (lng: number) => ({ lng, lat: 50 });

  it('finds a place by name within its region, ignoring apostrophes', () => {
    const geo = [
      geoPlace('Кам’янка', { center: point(31) }),
      geoPlace('Камянка', { region: '15' }),
    ];
    expect(center([place('X', "Кам'янка", 32, 6, 1, 5)], geo)).toEqual(point(31));
  });

  it('uses the community to choose between namesakes, and does not guess', () => {
    const geo = [
      geoPlace('Мирне', { center: point(31) }),
      geoPlace('Мирне', { center: point(32), communities: ['kalytianska'] }),
    ];
    const mine = place('X', 'Мирне', 32, 6, 1, 5);
    expect(center([mine, place('C', 'Мирне', 32, 6, 2, 5)], geo)).toEqual(point(31));
    // Nothing tells which of the two it is.
    const unknown = geo.map((candidate) => ({ ...candidate, communities: [], districts: [] }));
    expect(center([mine], unknown)).toBeNull();
    // The only candidate may be the village.
    const one = [geoPlace('Мирне', { communities: [] })];
    expect(center([mine, place('C', 'Мирне', 32, 6, 2, 5)], one)).toBeNull();
  });

  it('knows the center of a community by its role', () => {
    const geo = [
      geoPlace('Бар', { feature: 'PPLA3', center: point(31) }),
      geoPlace('Бар', { center: point(33) }),
    ];
    const rows = build([place('M', 'Бар', 32, 6, 1, 1), place('X', 'Бар', 32, 6, 1, 65)], geo);
    expect(rows.map((row) => row.center)).toEqual([point(31), null, null]);
  });

  it('finds a settlement by its railway station', () => {
    const geo = [geoPlace('Гадаї', { isStation: true, center: point(31) })];
    expect(center([place('X', 'Гадаї', 32, 6, 1, 5)], geo)).toEqual(point(31));
    expect(center([place('M', 'Гадаї', 32, 6, 1, 5)], geo)).toBeNull();
  });

  it('prefers a correction by hand', () => {
    const overrides = { [code(32, 6, 1, 1)]: { center: point(35) } };
    const geo = [geoPlace('Бровари')];
    expect(center([place('M', 'Бровари', 32, 6, 1, 1)], geo, overrides)).toEqual(point(35));
  });
});

describe('GeoNames files', () => {
  it('reads places with the names of their units', () => {
    const row = (id: string, name: string, kind: string, code: string, units: string[]) =>
      [
        id,
        name,
        name,
        '',
        '50.5',
        '30.7',
        kind,
        code,
        'UA',
        '',
        ...units,
        '',
        '900',
        '',
        '',
        '',
        '',
      ].join('\t');
    const places = [
      row('1', 'Brovary Raion', 'A', 'ADM2', ['13', 'a', '']),
      row('2', 'Brovarska terytorialna hromada', 'A', 'ADM3', ['13', 'a', 'b']),
      row('3', 'Brovary', 'P', 'PPLA2', ['13', 'a', 'b']),
      row('4', 'Stantsiya Hadai', 'S', 'RSTN', ['13', 'a', 'b']),
      row('5', 'Old', 'P', 'PPLH', ['13', 'a', 'b']),
    ].join('\n');
    const names = [
      ['9', '1', 'uk', 'Броварський район', '', '', '', ''],
      ['9', '3', 'uk', 'Бровари', '1', '', '', ''],
      ['9', '3', 'uk', 'Стара назва', '', '', '', '1'],
      ['9', '3', 'de', 'Browary', '', '', '', ''],
    ]
      .map((cells) => cells.join('\t'))
      .join('\n');
    const [brovary, station, ...rest] = readGeoNames(places, names);
    expect(rest).toEqual([]);
    expect(brovary).toMatchObject({
      names: ['Brovary', 'Бровари'],
      districts: ['brovary', 'brovarskyi'],
      communities: ['brovarska'],
      center: { lng: 30.7, lat: 50.5 },
      population: 900,
    });
    expect(station).toMatchObject({ isStation: true, names: ['Hadai'] });
  });
});
