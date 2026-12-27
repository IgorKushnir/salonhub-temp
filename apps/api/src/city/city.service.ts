import { Injectable } from '@nestjs/common';
import {
  type AddressQuery,
  type AddressSuggestion,
  AddressSuggestionSchema,
  type City as CityView,
  type CityQuery,
  CitySchema,
  type CityWithCount,
  CityWithCountSchema,
  type CityWithDistricts,
  CityWithDistrictsSchema,
  searchWords,
} from '@salonhub/shared';
import { DataSource, type FindOptionsWhere } from 'typeorm';
import { notFound } from '../common/errors';
import { City, District } from '../database/entities';
import { AddressSearch } from './address-search';

const MAX_FOUND = 20;
const MAX_WITH_BUSINESSES = 60;

const HAS_BUSINESSES = `EXISTS (
  SELECT 1 FROM "business_locations" AS "location"
  JOIN "businesses" AS "business" ON "business"."id" = "location"."business_id"
  WHERE "location"."city_id" = city.id AND "business"."status" = 'PUBLISHED')`;

@Injectable()
export class CityService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly addressSearch: AddressSearch,
  ) {}

  /** Active cities with a word that begins with the text; the largest ones without a text. */
  async search({ search, with_businesses }: CityQuery): Promise<CityView[]> {
    const words = searchWords(search);
    if (search && !words.length) return [];
    // A space before the name and the text makes the beginning of every word look the same.
    const position = (locale: string) =>
      `strpos(' ' || search_words(city.name ->> '${locale}'), :text)`;
    const [en, ua] = [position('en'), position('ua')];
    const found = this.dataSource
      .createQueryBuilder(City, 'city')
      .where(`city.is_active AND (${en} > 0 OR ${ua} > 0)`)
      .setParameter('text', ` ${words.join(' ')}`);
    if (with_businesses) found.andWhere(HAS_BUSINESSES);
    const cities = await found
      .addSelect(`${en} = 1 OR ${ua} = 1`, 'begins')
      .orderBy('begins', 'DESC')
      .addOrderBy('city.population', 'DESC', 'NULLS LAST')
      .addOrderBy('city.slug')
      .limit(MAX_FOUND)
      .getMany();
    return CitySchema.array().parse(cities);
  }

  /** Active cities with published businesses, those with the most first. */
  async withBusinesses(): Promise<CityWithCount[]> {
    const cities: unknown = await this.dataSource.query(
      `SELECT "city"."slug", "city"."name", "city"."region",
         CAST(count(*) AS int) AS "businesses_count"
       FROM "businesses" AS "business"
       JOIN "business_locations" AS "location" ON "location"."business_id" = "business"."id"
       JOIN "cities" AS "city" ON "city"."id" = "location"."city_id"
       WHERE "business"."status" = 'PUBLISHED' AND "city"."is_active"
       GROUP BY "city"."id"
       ORDER BY "businesses_count" DESC, "city"."name" ->> 'en', "city"."slug"
       LIMIT $1`,
      [MAX_WITH_BUSINESSES],
    );
    return CityWithCountSchema.array().parse(cities);
  }

  /** For public pages, so only an active city. */
  bySlug(slug: string): Promise<CityWithDistricts> {
    return this.read({ slug, is_active: true });
  }

  /** Also an inactive city, so that a location saved earlier can still be shown. */
  get(id: string): Promise<CityWithDistricts> {
    return this.read({ id });
  }

  private async read(where: FindOptionsWhere<City>): Promise<CityWithDistricts> {
    const { manager } = this.dataSource;
    const city = await manager.findOneBy(City, where);
    if (!city) throw notFound('City');
    const districts = await manager.find(District, {
      where: { city_id: city.id },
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
