import { type LocalizedName, slugify, transliterate } from '@salonhub/shared';
import { distanceKm } from '../src/city/distance.ts';

/** One row of the KATOTTG register: codes from the first level down to its own. */
export interface RegisterRow {
  codes: string[];
  category: string;
  name: string;
}
export interface Point {
  lng: number;
  lat: number;
}
/** A populated place of GeoNames with the names of the units it lies in. */
export interface GeoPlace {
  names: string[];
  /** A railway station: many settlements grew around one and are listed only as such. */
  isStation: boolean;
  /** GeoNames code of the region. */
  region: string;
  districts: string[];
  communities: string[];
  feature: string;
  center: Point;
  population: number;
}
/** A row of `cities.json`. */
export interface CityRow {
  katottg_code: string;
  slug: string;
  name: LocalizedName;
  region: LocalizedName;
  center: Point | null;
  population: number | null;
}
/** Corrections by register code; the name is only for the reader. */
export type Overrides = Record<string, { name?: string; center?: Point; population?: number }>;

/** Kyiv and Sevastopol, cities, settlements. Villages (`C`) are not listed yet. */
const LISTED = ['K', 'M', 'X'];
const PLACES = [...LISTED, 'C'];
const SPECIAL_CITY: LocalizedName = {
  en: 'City with special status',
  ua: 'Місто зі спеціальним статусом',
};
/** English name and GeoNames code by the name in the register. */
const REGIONS: Record<string, { en: string; geonames: string }> = {
  'Автономна Республіка Крим': { en: 'Autonomous Republic of Crimea', geonames: '11' },
  Вінницька: { en: 'Vinnytsia region', geonames: '23' },
  Волинська: { en: 'Volyn region', geonames: '24' },
  Дніпропетровська: { en: 'Dnipropetrovsk region', geonames: '04' },
  Донецька: { en: 'Donetsk region', geonames: '05' },
  Житомирська: { en: 'Zhytomyr region', geonames: '27' },
  Закарпатська: { en: 'Zakarpattia region', geonames: '25' },
  Запорізька: { en: 'Zaporizhzhia region', geonames: '26' },
  'Івано-Франківська': { en: 'Ivano-Frankivsk region', geonames: '06' },
  Київська: { en: 'Kyiv region', geonames: '13' },
  Кіровоградська: { en: 'Kirovohrad region', geonames: '10' },
  Луганська: { en: 'Luhansk region', geonames: '14' },
  Львівська: { en: 'Lviv region', geonames: '15' },
  Миколаївська: { en: 'Mykolaiv region', geonames: '16' },
  Одеська: { en: 'Odesa region', geonames: '17' },
  Полтавська: { en: 'Poltava region', geonames: '18' },
  Рівненська: { en: 'Rivne region', geonames: '19' },
  Сумська: { en: 'Sumy region', geonames: '21' },
  Тернопільська: { en: 'Ternopil region', geonames: '22' },
  Харківська: { en: 'Kharkiv region', geonames: '07' },
  Херсонська: { en: 'Kherson region', geonames: '08' },
  Хмельницька: { en: 'Khmelnytskyi region', geonames: '09' },
  Черкаська: { en: 'Cherkasy region', geonames: '01' },
  Чернівецька: { en: 'Chernivtsi region', geonames: '03' },
  Чернігівська: { en: 'Chernihiv region', geonames: '02' },
};
/** Kyiv and Sevastopol are regions of their own. */
const SPECIAL_CITIES: Record<string, string> = { Київ: '12', Севастополь: '20' };

/** GeoNames counts towns around Sevastopol to the city, the register to Crimea. */
const SHARED: Record<string, string[]> = { '11': ['20'] };

const APOSTROPHES = /['’ʼ`´]/g;
export const nameKey = (name: string) =>
  name.normalize('NFC').toLowerCase().replace(APOSTROPHES, '').replace(/\s+/g, ' ').trim();
/**
 * Latin name of a district or community without its kind, because GeoNames has some of them only
 * in English: `Броварська міська громада` and `Brovarska terytorialna hromada` → `brovarska`.
 */
export const unitKey = (name: string) =>
  nameKey(transliterate(name.toLowerCase()))
    .replace(/ (?:(?:miska|selyshchna|silska) )?(?:terytorialna )?hromada$/, '')
    .replace(/ (?:raion|rayon|district)$/, '');
const cleanName = (name: string) => name.replace(APOSTROPHES, "'").replace(/\s+/g, ' ').trim();

interface Place {
  code: string;
  category: string;
  name: string;
  /** Codes and names of the units above, `null` for Kyiv and Sevastopol. */
  units: { region: string; district: string; community: string } | null;
  geonames: string[];
}

function readPlaces(register: RegisterRow[]): Place[] {
  const names = new Map(register.map((row) => [row.codes.at(-1)!, cleanName(row.name)]));
  const nameOf = (code: string | undefined) => {
    const name = code && names.get(code);
    if (!name) throw new Error(`The register has no unit ${code}`);
    return name;
  };
  return register
    .filter((row) => PLACES.includes(row.category))
    .map(({ codes, category, name: raw }) => {
      const code = codes.at(-1)!;
      const name = cleanName(raw);
      if (category === 'K') {
        const geonames = SPECIAL_CITIES[name];
        if (!geonames) throw new Error(`Unknown city with special status: ${name}`);
        return { code, category, name, units: null, geonames: [geonames] };
      }
      const region = nameOf(codes[0]);
      const geonames = REGIONS[region]?.geonames ?? SPECIAL_CITIES[region];
      if (!geonames) throw new Error(`Unknown region: ${region}`);
      // Settlements of Kyiv and Sevastopol have a city district instead of a community.
      const [district, community] = [nameOf(codes[1]), nameOf(codes[2] ?? codes[1])];
      const units = { region, district, community };
      return { code, category, name, units, geonames: [geonames, ...(SHARED[geonames] ?? [])] };
    });
}

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) group.push(item);
    else groups.set(key(item), [item]);
  }
  return groups;
}

/** Number of a place within its community, the last meaningful part of the register code. */
const placeNumber = (code: string) => code.slice(9, 12);
/** The register begins each community with its center. */
const isSeat = ({ code, units }: Place) => units !== null && placeNumber(code) === '001';
const isGeoSeat = ({ feature }: GeoPlace) => /^PPL[AC]/.test(feature);

/** GeoNames sometimes lists one place twice, a short distance apart. */
const SAME_PLACE_KM = 5;

function onlyOne(candidates: GeoPlace[], category: string): GeoPlace | null {
  const seats = candidates.filter(isGeoSeat);
  const pool = category !== 'X' && seats.length ? seats : candidates;
  const [first, ...others] = [...pool].sort((a, b) => b.population - a.population);
  if (!first) return null;
  const same = others.every((other) => distanceKm(first.center, other.center) <= SAME_PLACE_KM);
  return same ? first : null;
}

/**
 * Finds the places in GeoNames by name within the community, the district, then the region. A level
 * counts only when the register, villages included, has one place with the name there; otherwise
 * the candidate may be another one. The center of a community is known by its role as well.
 */
function matcher(places: Place[], geo: GeoPlace[]) {
  const levels = [
    (p: Place) => `${p.geonames[0]}|${p.units?.district}|${p.units?.community}|${nameKey(p.name)}`,
    (p: Place) => `${p.geonames[0]}|${p.units?.district}|${nameKey(p.name)}`,
    (p: Place) => `${p.geonames[0]}|${nameKey(p.name)}`,
  ];
  const namesakes = levels.map((level) => groupBy(places, level));
  // The village next to a station often has the same name, so only settlements are compared.
  const settlements = places.filter((place) => place.category === 'X');
  const settlementNamesakes = levels.map((level) => groupBy(settlements, level));
  const byName = new Map<string, GeoPlace[]>();
  for (const candidate of geo) {
    for (const name of new Set(candidate.names.map(nameKey))) {
      const key = `${candidate.region}|${name}`;
      byName.set(key, [...(byName.get(key) ?? []), candidate]);
    }
  }
  return (place: Place): GeoPlace | null => {
    // GeoNames has some places only in English.
    const keys = [nameKey(place.name), nameKey(transliterate(place.name))];
    const named = place.geonames.flatMap((region) =>
      keys.flatMap((key) => byName.get(`${region}|${key}`) ?? []),
    );
    const found = [...new Set(named)];
    const district = unitKey(place.units?.district ?? '');
    const community = unitKey(place.units?.community ?? '');
    const pools = (candidates: GeoPlace[]) => {
      // Not within the district: GeoNames still has many districts of before 2020.
      const inCommunity = candidates.filter(({ communities }) => communities.includes(community));
      const inDistrict = candidates.filter(({ districts }) => districts.includes(district));
      return [inCommunity, inDistrict, candidates] as const;
    };
    const search = (candidates: GeoPlace[], counts: Map<string, Place[]>[]) => {
      for (const [i, pool] of pools(candidates).entries()) {
        if (counts[i]!.get(levels[i]!(place))!.length > 1) continue;
        const match = onlyOne(pool, place.category);
        if (match) return match;
      }
      return null;
    };
    const towns = found.filter((candidate) => !candidate.isStation);
    if (isSeat(place)) {
      const [inCommunity, inDistrict] = pools(towns);
      // Some centers have no mark or no community, but smaller namesakes have no population.
      const seat =
        onlyOne(inCommunity.filter(isGeoSeat), place.category) ??
        onlyOne(inDistrict.filter(isGeoSeat), place.category) ??
        onlyOne(
          inCommunity.filter(({ population }) => population > 0),
          place.category,
        );
      if (seat) return seat;
    }
    return (
      search(towns, namesakes) ??
      (place.category === 'X'
        ? search(
            found.filter((candidate) => candidate.isStation),
            settlementNamesakes,
          )
        : null)
    );
  };
}

type Level = 0 | 1 | 2 | 3;

function regionText({ units, category, code }: Place, level: Level): LocalizedName {
  if (!units) return SPECIAL_CITY;
  const { region, district, community } = units;
  const known = REGIONS[region];
  const base = known
    ? { en: known.en, ua: known.en.endsWith(' region') ? `${region} область` : region }
    : { en: transliterate(region), ua: region };
  if (level === 0) return base;
  if (level === 1) {
    return {
      en: `${base.en}, ${transliterate(district)} district`,
      ua: `${base.ua}, ${district} район`,
    };
  }
  // Even one community may have two places with one name: only the register code differs.
  const number = level === 3 && category === 'X' ? placeNumber(code) : null;
  return {
    en: `${base.en}, ${transliterate(community)} community${number ? `, settlement ${number}` : ''}`,
    ua: `${base.ua}, ${community} громада${number ? `, селище ${number}` : ''}`,
  };
}

/** The first level at which a place differs from the others with its name. */
function levelOf(place: Place, others: Place[]): Level {
  const { units } = place;
  const same = others.filter((other) => other.units?.region === units?.region);
  if (!units || !same.length) return 0;
  const near = same.filter((other) => other.units?.district === units.district);
  if (!near.length) return 1;
  return near.some((other) => other.units?.community === units.community) ? 3 : 2;
}

/**
 * Plain slugs go to the only city, or the only place, with a name. The others get the region, then
 * the district, the community, then the number in the register. A slug that was given before never changes.
 */
function assignSlugs(places: Place[], previous: Map<string, string>): Map<string, string> {
  const slugs = new Map<string, string>();
  for (const { code } of places) {
    const slug = previous.get(code);
    if (slug) slugs.set(code, slug);
  }
  // A slug of a place that has left the register may still be stored.
  const used = new Set(previous.values());
  const variants = (place: Place): string[] => {
    const name = slugify(place.name);
    if (!place.units) return [name];
    const { region, district, community } = place.units;
    const regionSlug = slugify((REGIONS[region]?.en ?? region).replace(/ region$/, ''));
    return [
      `${name}-${regionSlug}`,
      `${name}-${regionSlug}-${slugify(district)}`,
      `${name}-${regionSlug}-${slugify(district)}-${slugify(community)}`,
      `${name}-${regionSlug}-${slugify(district)}-${slugify(community)}-${placeNumber(place.code)}`,
    ];
  };
  for (const [name, group] of groupBy(places, (place) => slugify(place.name))) {
    const cities = group.filter((place) => place.category !== 'X');
    const plain = cities.length === 1 ? cities[0] : group.length === 1 ? group[0] : null;
    for (const place of group) {
      if (slugs.has(place.code)) continue;
      const others = group.filter((other) => other !== place && other !== plain).map(variants);
      const free = (place === plain ? [name] : [])
        .concat(variants(place).filter((slug, i) => !others.some((other) => other[i] === slug)))
        .find((slug) => !used.has(slug));
      if (!free) throw new Error(`No free slug for ${place.name} (${place.code})`);
      slugs.set(place.code, free);
      used.add(free);
    }
  }
  return slugs;
}

const round = (value: number) => Math.round(value * 1e5) / 1e5;

export function buildCities({
  register,
  geo,
  overrides,
  previous,
}: {
  register: RegisterRow[];
  geo: GeoPlace[];
  overrides: Overrides;
  previous: Pick<CityRow, 'katottg_code' | 'slug'>[];
}): CityRow[] {
  const places = readPlaces(register);
  const match = matcher(places, geo);
  const listed = places
    .filter((place) => LISTED.includes(place.category))
    .sort((a, b) => (a.code < b.code ? -1 : 1));
  const slugs = assignSlugs(listed, new Map(previous.map((row) => [row.katottg_code, row.slug])));
  const namesakes = groupBy(listed, (place) => nameKey(place.name));
  return listed.map((place) => {
    const found = match(place);
    const override = overrides[place.code];
    const center = override?.center ?? found?.center ?? null;
    const others = namesakes.get(nameKey(place.name))!.filter((other) => other !== place);
    return {
      katottg_code: place.code,
      slug: slugs.get(place.code)!,
      name: { en: transliterate(place.name), ua: place.name },
      region: regionText(place, levelOf(place, others)),
      center: center && { lng: round(center.lng), lat: round(center.lat) },
      population: override?.population ?? (found?.population || null),
    };
  });
}

/** One row per line, so that a new edition gives a readable diff. */
export const formatCities = (rows: CityRow[]): string =>
  `[\n${rows.map((row) => `  ${JSON.stringify(row)}`).join(',\n')}\n]\n`;
