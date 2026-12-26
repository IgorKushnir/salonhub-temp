import { type GeoPlace, unitKey } from './cities.ts';

const rows = (text: string) =>
  text
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split('\t'));

/** `Станція Зятківці` → `Зятківці`. */
const stationTown = (name: string) =>
  name.replace(/^(?:залізнична )?(?:станція|зупинка|роз['’ʼ]їзд|stantsiya|stantsiia) /i, '');

/**
 * Reads `UA.txt` and the alternate names of GeoNames.
 * Columns: https://download.geonames.org/export/dump/readme.txt
 */
export function readGeoNames(places: string, alternateNames: string): GeoPlace[] {
  const ukrainian = new Map<string, string[]>();
  for (const [, id, language, name, , , , historic] of rows(alternateNames)) {
    if (language !== 'uk' || historic?.trim() === '1') continue;
    ukrainian.set(id!, [...(ukrainian.get(id!) ?? []), name!]);
  }
  const all = rows(places);
  const units = new Map<string, string[]>();
  for (const row of all) {
    const [id, name, , , , , , code, , , region, district, community] = row;
    if (code !== 'ADM2' && code !== 'ADM3') continue;
    const key = [region, district, ...(code === 'ADM3' ? [community] : [])].join('|');
    units.set(key, [
      ...(units.get(key) ?? []),
      ...[name!, ...(ukrainian.get(id!) ?? [])].map(unitKey),
    ]);
  }
  return all.flatMap((row) => {
    const [id, name, , alternates, lat, lng, kind, feature, , , region, district, community] = row;
    // Destroyed and historical places, and parts of other places, are not candidates.
    const isPlace = kind === 'P' && !['PPLH', 'PPLQ', 'PPLW', 'PPLX'].includes(feature!);
    const isStation = feature === 'RSTN' || feature === 'RSTP';
    if (!isPlace && !isStation) return [];
    const names = [name!, ...(ukrainian.get(id!) ?? alternates!.split(',').filter(Boolean))];
    return {
      names: isStation ? names.map(stationTown) : names,
      isStation,
      region: region!,
      districts: units.get([region, district].join('|')) ?? [],
      communities: units.get([region, district, community].join('|')) ?? [],
      feature: feature!,
      center: { lng: Number(lng), lat: Number(lat) },
      population: Number(row[14]),
    };
  });
}
