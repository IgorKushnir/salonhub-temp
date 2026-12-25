import type {
  DataSource,
  DeepPartial,
  EntityManager,
  EntityTarget,
  FindOptionsWhere,
} from 'typeorm';
import { Category, City, District, ProcedureGroup, ProcedureTemplate } from './entities';
import { seedCatalog, seedCities } from './seed-data';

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

/** Cities and the starter catalog. Safe to run repeatedly. */
export function seed(dataSource: DataSource): Promise<void> {
  return dataSource.transaction(async (manager) => {
    // Two seeds started at once would otherwise both insert.
    await manager.query(`SELECT pg_advisory_xact_lock(hashtext('salonhub-seed'))`);
    for (const { slug, name, districts = [] } of seedCities) {
      const city_id = await ensure(manager, City, { slug }, { name });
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
