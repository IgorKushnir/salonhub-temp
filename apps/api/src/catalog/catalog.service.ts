import { Injectable } from '@nestjs/common';
import { type CatalogTree, CatalogTreeSchema, type Locale, localizeName } from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { Category } from '../database/entities';
import { CatalogRepository } from './catalog.repository';

@Injectable()
export class CatalogService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly catalogRepository: CatalogRepository,
  ) {}

  /** Active nodes only: an inactive one also hides everything below it. */
  public async tree(locale: Locale): Promise<CatalogTree> {
    const { manager } = this.dataSource;
    const [categories, groups] = await Promise.all([
      this.catalogRepository.findActiveCategories(manager),
      this.catalogRepository.findActiveGroups(manager),
    ]);
    const node = <T extends { name: Category['name'] }>(value: T) => ({
      ...value,
      name: localizeName(value.name, locale),
    });
    return CatalogTreeSchema.parse(
      categories.map((category) => ({
        ...node(category),
        groups: groups.filter((group) => group.category_id === category.id).map(node),
      })),
    );
  }

  /** Slugs of the active categories in which the public search finds a business of the city. */
  public withBusinesses(city: string): Promise<string[]> {
    return this.catalogRepository.findSlugsWithBusinesses(this.dataSource.manager, city);
  }
}
