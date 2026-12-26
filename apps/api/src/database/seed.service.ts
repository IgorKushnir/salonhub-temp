import type {
  DataSource,
  DeepPartial,
  EntityManager,
  EntityTarget,
  FindOptionsWhere,
} from 'typeorm';
import { Category, City, District, ProcedureGroup, ProcedureTemplate } from './entities';
import cities from './data/cities.json';
import { seedCatalog, seedDistricts } from './seed-data';

/** Inserts a row unless one with the same key exists, which is left as admins edited it. */
async function ensure<T extends { id: string }>(
  manager: EntityManager,
  entity: EntityTarget<T>,
  key: Partial<T>,
  values: Partial<T>,
): Promise<string> {
  const where = key as FindOptionsWhere<T>;
  const existing = await manager.findOneBy(entity, where);
  if (existing) return existing.id;
  const created = manager.create(entity, { ...key, ...values } as DeepPartial<T>);
  return (await manager.save(created)).id;
}

const CITY_BATCH = 500;

/**
 * Adds the places of the register that are not in the table. A city that is there under the same
 * slug without a code, like the first five, only gets the new details.
 */
async function seedCities(manager: EntityManager): Promise<void> {
  for (let i = 0; i < cities.length; i += CITY_BATCH) {
    await manager.query(
      `INSERT INTO "cities" ("slug", "name", "katottg_code", "region", "center", "population")
       SELECT "slug", "name", "katottg_code", "region",
         CASE WHEN jsonb_typeof("center") = 'object' THEN
           ST_SetSRID(ST_MakePoint(("center"->>'lng')::float, ("center"->>'lat')::float), 4326)::geography
         END,
         "population"
       FROM jsonb_to_recordset($1::jsonb) AS "place"(
         "slug" text, "name" jsonb, "katottg_code" text, "region" jsonb, "center" jsonb,
         "population" integer
       )
       WHERE NOT EXISTS (
         SELECT 1 FROM "cities" WHERE "cities"."katottg_code" = "place"."katottg_code"
       )
       ON CONFLICT ("slug") DO UPDATE SET
         "katottg_code" = EXCLUDED."katottg_code",
         "region" = EXCLUDED."region",
         "center" = EXCLUDED."center",
         "population" = EXCLUDED."population"
       WHERE "cities"."katottg_code" IS NULL`,
      [JSON.stringify(cities.slice(i, i + CITY_BATCH))],
    );
  }
}

/** Cities and the starter catalog. Safe to run repeatedly. */
export function seed(dataSource: DataSource): Promise<void> {
  return dataSource.transaction(async (manager) => {
    // Two seeds started at once would otherwise both insert.
    await manager.query(`SELECT pg_advisory_xact_lock(hashtext('salonhub-seed'))`);
    await seedCities(manager);
    for (const [slug, districts] of Object.entries(seedDistricts)) {
      const { id: city_id } = await manager.findOneByOrFail(City, { slug });
      for (const district of districts) {
        await ensure(manager, District, { city_id, slug: district.slug }, { name: district.name });
      }
    }
    for (const [sort, category] of seedCatalog.entries()) {
      const { slug, name } = category;
      const category_id = await ensure(manager, Category, { slug }, { name, sort });
      for (const [groupSort, group] of category.groups.entries()) {
        const group_id = await ensure(
          manager,
          ProcedureGroup,
          { category_id, slug: group.slug },
          { name: group.name, sort: groupSort },
        );
        for (const [templateSort, template] of group.templates.entries()) {
          const { slug: templateSlug, ...values } = template;
          await ensure(
            manager,
            ProcedureTemplate,
            { group_id, slug: templateSlug },
            { ...values, sort: templateSort },
          );
        }
      }
    }
  });
}
