import { type CatalogTree, CatalogTreeSchema } from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Category, ProcedureGroup, ProcedureTemplate } from '../database/entities';
import { uniqueSlug } from '../test/database';
import { type Api, startApi } from '../test/http';

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

describe('GET /catalog', () => {
  it('returns active nodes in order, in the requested language', async () => {
    const { manager } = api.db;
    const node = (sort: number, is_active = true) => ({
      slug: uniqueSlug(`node-${sort}`),
      name: { en: `Name ${sort}`, ua: `Назва ${sort}` },
      sort,
      is_active,
    });
    const save = async <T extends { id: string }>(entity: new () => T, values: object) =>
      (await manager.save(entity, values as T)).id;
    // Other test files add categories too, so only these two are compared.
    const [second, first, hidden] = [
      await save(Category, node(2000)),
      await save(Category, node(1000)),
      await save(Category, node(3000, false)),
    ];
    const group = (sort: number, is_active = true) =>
      save(ProcedureGroup, { ...node(sort, is_active), category_id: first });
    const [groupB, groupA, off] = [await group(2), await group(1), await group(3, false)];
    const template = (group_id: string, sort: number, is_active = true) =>
      save(ProcedureTemplate, { ...node(sort, is_active), group_id });
    const [templateB, templateA] = [await template(groupA, 2), await template(groupA, 1)];
    await template(groupA, 3, false);
    await template(off, 1);

    const read = async (query: string) => {
      const response = await api.send('get', `/catalog${query}`);
      expect(response.status).toBe(200);
      return (CatalogTreeSchema.parse(response.body) as CatalogTree).filter((category) =>
        [first, second, hidden].includes(category.id),
      );
    };
    const tree = await read('?locale=ua');
    expect(tree.map((category) => category.id)).toEqual([first, second]);
    expect(tree[0]).toMatchObject({
      name: 'Назва 1000',
      groups: [
        {
          id: groupA,
          name: 'Назва 1',
          templates: [{ id: templateA }, { id: templateB, name: 'Назва 2' }],
        },
        { id: groupB, templates: [] },
      ],
    });
    expect(tree[0]!.groups[0]!.templates).toHaveLength(2);
    for (const query of ['', '?locale=de']) {
      expect((await read(query))[0]!.name).toBe('Name 1000');
    }
  });
});
