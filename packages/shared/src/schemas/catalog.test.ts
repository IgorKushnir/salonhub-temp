import { describe, expect, it } from 'vitest';
import { buildCatalogTree } from '../rules/catalog';
import { expectValid, issues, NAME } from '../test/helpers';
import { CreateCategorySchema, CreateProcedureGroupSchema } from './catalog';

describe('catalog', () => {
  it('requires every locale and an ASCII slug', () => {
    expectValid(CreateCategorySchema, { slug: 'hair', name: NAME });
    expect(issues(CreateCategorySchema, { slug: 'hair', name: { en: 'Hair' } })).toEqual([
      'name.ua',
    ]);
    expect(issues(CreateCategorySchema, { slug: 'волосся', name: NAME })).toEqual(['slug']);
  });

  it('requires a parent', () => {
    expect(issues(CreateProcedureGroupSchema, { slug: 'a', name: NAME })).toEqual(['category_id']);
  });

  it('builds a tree of active nodes, sorted and localized', () => {
    const node = (id: string, sort: number, is_active = true) => ({
      id,
      slug: id,
      name: { en: `${id} en`, ua: `${id} ua` },
      sort,
      is_active,
    });
    const tree = buildCatalogTree(
      {
        categories: [node('c2', 2), node('c1', 1)],
        groups: [
          { ...node('g3', 1000), category_id: 'c1' },
          { ...node('g1', 0), category_id: 'c1' },
          { ...node('g2', 1, false), category_id: 'c1' },
        ],
      },
      'ua',
    );
    expect(tree).toEqual([
      {
        id: 'c1',
        slug: 'c1',
        name: 'c1 ua',
        groups: [
          { id: 'g1', slug: 'g1', name: 'g1 ua' },
          { id: 'g3', slug: 'g3', name: 'g3 ua' },
        ],
      },
      { id: 'c2', slug: 'c2', name: 'c2 ua', groups: [] },
    ]);
    const fallback = buildCatalogTree({ categories: [node('c1', 1)], groups: [] }, 'de');
    expect(fallback[0]?.name).toBe('c1 ua');
  });
});
