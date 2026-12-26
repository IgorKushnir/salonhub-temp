import { Injectable } from '@nestjs/common';
import { type CatalogTree, CatalogTreeSchema, type Locale, localizeName } from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { Category, ProcedureGroup, ProcedureTemplate } from '../database/entities';

@Injectable()
export class CatalogService {
  constructor(private readonly dataSource: DataSource) {}

  /** Active nodes only: an inactive one also hides everything below it. */
  async tree(locale: Locale): Promise<CatalogTree> {
    const { manager } = this.dataSource;
    const active = { where: { is_active: true }, order: { sort: 'ASC', slug: 'ASC' } } as const;
    const [categories, groups, templates] = await Promise.all([
      manager.find(Category, active),
      manager.find(ProcedureGroup, active),
      manager.find(ProcedureTemplate, active),
    ]);
    const node = <T extends { name: Category['name'] }>(value: T) => ({
      ...value,
      name: localizeName(value.name, locale),
    });
    return CatalogTreeSchema.parse(
      categories.map((category) => ({
        ...node(category),
        groups: groups
          .filter((group) => group.category_id === category.id)
          .map((group) => ({
            ...node(group),
            templates: templates.filter((template) => template.group_id === group.id).map(node),
          })),
      })),
    );
  }
}
