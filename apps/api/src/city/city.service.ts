import { Injectable } from '@nestjs/common';
import {
  type AddressQuery,
  type AddressSuggestion,
  AddressSuggestionSchema,
  type City as CityView,
  type CityQuery,
  CitySchema,
  type CityWithDistricts,
  CityWithDistrictsSchema,
} from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { notFound } from '../common/errors';
import { City, District } from '../database/entities';
import { AddressSearch } from './address-search';
import { normalizedPlaceNameSql, normalizePlaceName } from './place-name';

const MAX_FOUND = 20;

@Injectable()
export class CityService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly addressSearch: AddressSearch,
  ) {}

  /** Active cities with a word that begins with the text; the largest ones without a text. */
  async search({ search }: CityQuery): Promise<CityView[]> {
    // A space before the name and the text makes the beginning of every word look the same.
    const position = (locale: string) =>
      `strpos(' ' || ${normalizedPlaceNameSql(`city.name ->> '${locale}'`)}, :text)`;
    const [en, ua] = [position('en'), position('ua')];
    const cities = await this.dataSource
      .createQueryBuilder(City, 'city')
      .where(`city.is_active AND (${en} > 0 OR ${ua} > 0)`)
      .setParameter('text', ` ${normalizePlaceName(search)}`)
      .addSelect(`${en} = 1 OR ${ua} = 1`, 'begins')
      .orderBy('begins', 'DESC')
      .addOrderBy('city.population', 'DESC', 'NULLS LAST')
      .addOrderBy('city.slug')
      .limit(MAX_FOUND)
      .getMany();
    return CitySchema.array().parse(cities);
  }

  /** Also an inactive city, so that a location saved earlier can still be shown. */
  async get(id: string): Promise<CityWithDistricts> {
    const { manager } = this.dataSource;
    const city = await manager.findOneBy(City, { id });
    if (!city) throw notFound('City');
    const districts = await manager.find(District, {
      where: { city_id: id },
      order: { slug: 'ASC' },
    });
    return CityWithDistrictsSchema.parse({ ...city, districts });
  }

  async addresses(id: string, query: AddressQuery): Promise<AddressSuggestion[]> {
    const city = await this.dataSource.manager.findOneBy(City, { id });
    if (!city) throw notFound('City');
    return AddressSuggestionSchema.array().parse(await this.addressSearch.find(query, city));
  }
}
