import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type AddressQuery, type AddressSuggestion, searchWords } from '@salonhub/shared';
import { GeoapifyAnswerSchema, type GeoapifyResult } from '@salonhub/shared/server';
import { unavailable } from '../common/errors';
import { AddressSearch } from './address-search';
import { distanceKm } from './distance';
import type { AddressCity } from './types/address-search.types';

const URL_BASE = 'https://api.geoapify.com/v1/geocode/autocomplete';
const TIMEOUT_MS = 3000;
/** More than are shown, because results of other places are dropped. */
const REQUESTED = 20;
const MAX_SUGGESTIONS = 5;
const MAX_DISTANCE_KM = 40;

const noAnswer = () =>
  unavailable('ADDRESS_SEARCH_UNAVAILABLE', 'Address suggestions do not work now');

/** Suggestions from OpenStreetMap data through Geoapify. */
@Injectable()
export class GeoapifyAddressSearch extends AddressSearch {
  private readonly logger = new Logger(GeoapifyAddressSearch.name);

  constructor(private readonly config: ConfigService) {
    super();
  }

  public async find({ search }: AddressQuery, city: AddressCity): Promise<AddressSuggestion[]> {
    const key = this.config.get<string>('GEOAPIFY_API_KEY');
    if (!key) throw noAnswer();
    try {
      const response = await fetch(requestUrl(search, city, key), {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { results } = GeoapifyAnswerSchema.parse(await response.json());
      return toSuggestions(results, search, city);
    } catch (error) {
      // The address of the request contains the key, so only the kind of the error is logged.
      const { name, message } = error as Error;
      this.logger.warn(`No answer: ${/^HTTP \d+$/.test(message) ? message : name}`);
      throw noAnswer();
    }
  }
}

function requestUrl(search: string, { name, region, center }: AddressCity, key: string): URL {
  const url = new URL(URL_BASE);
  url.search = new URLSearchParams({
    text: [search, name.ua, region?.ua].filter(Boolean).join(', '),
    filter: center
      ? `circle:${center.lng},${center.lat},${MAX_DISTANCE_KM * 1000}`
      : 'countrycode:ua',
    ...(center && { bias: `proximity:${center.lng},${center.lat}` }),
    lang: 'uk',
    format: 'json',
    limit: String(REQUESTED),
    apiKey: key,
  }).toString();
  return url;
}

/** Streets and houses of the city itself. The provider also returns places around it. */
export function toSuggestions(
  results: GeoapifyResult[],
  search: string,
  city: AddressCity,
): AddressSuggestion[] {
  const plain = (name: string) => searchWords(name).join(' ');
  const cityName = plain(city.name.ua);
  const found = new Map<string, AddressSuggestion & { housenumber?: string }>();
  for (const { street, housenumber, city: place, lon: lng, lat } of results) {
    const geo = { lng, lat };
    if (!street || plain(place ?? '') !== cityName) continue;
    // Places with the same name in other regions.
    if (city.center && distanceKm(city.center, geo) > MAX_DISTANCE_KM) continue;
    const address = [street.replace(/^вул\.\s*/, 'вулиця '), housenumber]
      .filter(Boolean)
      .join(', ');
    if (!found.has(address)) {
      found.set(address, { address, geo, is_exact: Boolean(housenumber), housenumber });
    }
  }
  // The provider returns neighbouring houses in any order, so the typed number goes first.
  const words = search.toLowerCase().split(/[\s,]+/);
  const typed = ({ housenumber }: { housenumber?: string }) =>
    Number(housenumber !== undefined && words.includes(housenumber.toLowerCase()));
  return [...found.values()]
    .sort((a, b) => typed(b) - typed(a))
    .slice(0, MAX_SUGGESTIONS)
    .map(({ address, geo, is_exact }) => ({ address, geo, is_exact }));
}
