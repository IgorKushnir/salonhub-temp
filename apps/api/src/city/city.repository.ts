import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { City, District } from '../database/entities';

const HAS_BUSINESSES = `EXISTS (
  SELECT 1 FROM "business_locations" AS "location"
  JOIN "businesses" AS "business" ON "business"."id" = "location"."business_id"
  WHERE "location"."city_id" = city.id AND "business"."status" = 'PUBLISHED')`;

@Injectable()
export class CityRepository {
  public findById(manager: EntityManager, id: string): Promise<City | null> {
    return manager.findOneBy(City, { id });
  }

  public findActiveBySlug(manager: EntityManager, slug: string): Promise<City | null> {
    return manager.findOneBy(City, { slug, is_active: true });
  }

  public findDistricts(manager: EntityManager, city_id: string): Promise<District[]> {
    return manager.find(District, { where: { city_id }, order: { slug: 'ASC' } });
  }

  public existsDistrict(manager: EntityManager, city_id: string, id: string): Promise<boolean> {
    return manager.existsBy(District, { id, city_id });
  }

  /** Active cities with a word that begins with the words; the largest ones without words. */
  public search(
    manager: EntityManager,
    {
      words,
      with_businesses,
      limit,
    }: { words: string[]; with_businesses?: boolean; limit: number },
  ): Promise<City[]> {
    // A space before the name and the text makes the beginning of every word look the same.
    const position = (locale: string) =>
      `strpos(' ' || search_words(city.name ->> '${locale}'), :text)`;
    const [en, ua] = [position('en'), position('ua')];
    const found = manager
      .createQueryBuilder(City, 'city')
      .where(`city.is_active AND (${en} > 0 OR ${ua} > 0)`)
      .setParameter('text', ` ${words.join(' ')}`);
    if (with_businesses) found.andWhere(HAS_BUSINESSES);
    return found
      .addSelect(`${en} = 1 OR ${ua} = 1`, 'begins')
      .orderBy('begins', 'DESC')
      .addOrderBy('city.population', 'DESC', 'NULLS LAST')
      .addOrderBy('city.slug')
      .limit(limit)
      .getMany();
  }

  /** Active cities with the number of their published businesses, those with the most first. */
  public countBusinesses(manager: EntityManager, limit: number): Promise<unknown> {
    return manager.query(
      `SELECT "city"."slug", "city"."name", "city"."region",
         CAST(count(*) AS int) AS "businesses_count"
       FROM "businesses" AS "business"
       JOIN "business_locations" AS "location" ON "location"."business_id" = "business"."id"
       JOIN "cities" AS "city" ON "city"."id" = "location"."city_id"
       WHERE "business"."status" = 'PUBLISHED' AND "city"."is_active"
       GROUP BY "city"."id"
       ORDER BY "businesses_count" DESC, "city"."name" ->> 'en', "city"."slug"
       LIMIT $1`,
      [limit],
    );
  }
}
