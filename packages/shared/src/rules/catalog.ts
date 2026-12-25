import type { CatalogTree, Category, ProcedureGroup, ProcedureTemplate } from '../schemas/catalog';
import { localizeName } from '../schemas/common';

const visible = <T extends { sort: number; is_active: boolean }>(nodes: T[]) =>
  nodes.filter((node) => node.is_active).sort((a, b) => a.sort - b.sort);

/** Categories → groups → templates: active nodes ordered by `sort`, named in `locale`. */
export function buildCatalogTree(
  catalog: { categories: Category[]; groups: ProcedureGroup[]; templates: ProcedureTemplate[] },
  locale: string,
): CatalogTree {
  const base = (node: Category) => ({
    id: node.id,
    slug: node.slug,
    name: localizeName(node.name, locale),
  });
  return visible(catalog.categories).map((category) => ({
    ...base(category),
    groups: visible(catalog.groups.filter((g) => g.category_id === category.id)).map((group) => ({
      ...base(group),
      templates: visible(catalog.templates.filter((t) => t.group_id === group.id)).map(
        (template) => ({
          ...base(template),
          suggested_duration_min: template.suggested_duration_min,
        }),
      ),
    })),
  }));
}
