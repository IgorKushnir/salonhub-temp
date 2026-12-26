import type { CatalogTree, Category, ProcedureGroup } from '../schemas/catalog';
import { localizeName } from '../schemas/common';

const visible = <T extends { sort: number; is_active: boolean }>(nodes: T[]) =>
  nodes.filter((node) => node.is_active).sort((a, b) => a.sort - b.sort);

/** Categories → groups: active nodes ordered by `sort`, named in `locale`. */
export function buildCatalogTree(
  catalog: { categories: Category[]; groups: ProcedureGroup[] },
  locale: string,
): CatalogTree {
  const base = (node: Category | ProcedureGroup) => ({
    id: node.id,
    slug: node.slug,
    name: localizeName(node.name, locale),
  });
  return visible(catalog.categories).map((category) => ({
    ...base(category),
    groups: visible(catalog.groups.filter((group) => group.category_id === category.id)).map(base),
  }));
}
