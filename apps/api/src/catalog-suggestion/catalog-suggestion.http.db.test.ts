import { type CatalogSuggestion as View, CatalogSuggestionSchema } from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CatalogSuggestion, Category, ProcedureGroup } from '../database/entities';
import { expectSqlState, uniqueSlug } from '../test/database';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';

let api: Api;
const make = factories(() => api.db);
const { owner } = people(() => api);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

async function salon() {
  const { user, business, url } = await owner();
  const address = `${url}/catalog-suggestions`;
  return {
    business,
    category_id: business.category_id,
    list: async () => (await user.get(address)).body as View[],
    /** A category gets the closest one, unless the body has it. */
    suggest: (body: { kind: string; [field: string]: unknown }) =>
      user.post(address, {
        ...(body.kind === 'CATEGORY' && { nearest_category_id: business.category_id }),
        ...body,
      }),
  };
}
/** Unique, because categories are shared by all test files. */
const title = () => uniqueSlug('Японський манікюр');

describe('POST /businesses/:id/catalog-suggestions', () => {
  it('stores a pending suggestion and leaves the catalog alone', async () => {
    const { suggest, category_id } = await salon();
    const before = (await api.send('get', '/catalog')).body as { id: string; groups: unknown }[];
    const response = await suggest({
      kind: 'GROUP',
      category_id,
      name: ' Японський манікюр ',
      comment: 'With wax',
    });
    expect(response.status).toBe(201);
    expect(CatalogSuggestionSchema.parse(response.body)).toEqual(response.body);
    expect(response.body).toMatchObject({
      kind: 'GROUP',
      category: { id: category_id },
      name: 'Японський манікюр',
      comment: 'With wax',
      status: 'PENDING',
      reason: null,
      result: null,
    });
    const after = (await api.send('get', '/catalog')).body as typeof before;
    const own = (tree: typeof before) => tree.find((category) => category.id === category_id);
    expect(own(after)).toEqual(own(before));
  });

  it('checks the category', async () => {
    const { suggest, business } = await salon();
    const inactive = await make.category();
    await api.db.manager.update(Category, inactive.id, { is_active: false });
    for (const category_id of [inactive.id, business.id]) {
      const response = await suggest({ kind: 'GROUP', category_id, name: title() });
      expect(answer(response)).toEqual([422, 'CATEGORY_NOT_AVAILABLE']);
    }
    expect((await suggest({ kind: 'GROUP', name: title() })).status).toBe(400);
  });

  it('needs the closest category for a category, and only for it', async () => {
    const { suggest, business, category_id } = await salon();
    const response = await suggest({ kind: 'CATEGORY', name: title() });
    expect(response.status).toBe(201);
    expect(CatalogSuggestionSchema.parse(response.body)).toEqual(response.body);
    expect(response.body).toMatchObject({
      category: null,
      nearest_category: { id: category_id, name: { en: 'Name', ua: 'Назва' } },
    });

    const inactive = await make.category();
    await api.db.manager.update(Category, inactive.id, { is_active: false });
    for (const nearest_category_id of [inactive.id, business.id]) {
      const refused = await suggest({ kind: 'CATEGORY', name: title(), nearest_category_id });
      expect(answer(refused)).toEqual([422, 'CATEGORY_NOT_AVAILABLE']);
    }
    for (const body of [
      { kind: 'CATEGORY', nearest_category_id: undefined },
      { kind: 'GROUP', category_id, nearest_category_id: category_id },
    ]) {
      const refused = await suggest({ ...body, name: title() });
      expect(answer(refused)).toEqual([400, 'VALIDATION_FAILED']);
    }
  });

  it('refuses what the catalog has in any language and letter case', async () => {
    const { suggest, category_id } = await salon();
    const { manager } = api.db;
    const [en, ua] = [uniqueSlug('Pedicure'), uniqueSlug('Педикюр')];
    const group = await manager.save(
      manager.create(ProcedureGroup, { category_id, slug: 'pedicure', name: { en, ua: `${ua} ` } }),
    );
    const names = { kind: 'GROUP', category_id };
    for (const name of [en.toUpperCase(), ua.toLowerCase(), ` ${ua} `]) {
      expect(answer(await suggest({ ...names, name }))).toEqual([409, 'ALREADY_IN_CATALOG']);
    }
    // The same name in another category, or as a category, is something else.
    const elsewhere = { ...names, category_id: (await make.category()).id, name: en };
    expect((await suggest(elsewhere)).status).toBe(201);
    expect((await suggest({ kind: 'CATEGORY', name: en })).status).toBe(201);
    await manager.update(ProcedureGroup, group.id, { is_active: false });
    expect((await suggest({ ...names, name: en })).status).toBe(201);

    const zoo = uniqueSlug('Zoo');
    await manager.insert(Category, { slug: uniqueSlug('zoo'), name: { en: zoo, ua: 'Зоо' } });
    expect(answer(await suggest({ kind: 'CATEGORY', name: zoo.toLowerCase() }))).toEqual([
      409,
      'ALREADY_IN_CATALOG',
    ]);
  });

  it('accepts one of two equal suggestions, but one from each business', async () => {
    const [first, second] = [await salon(), await salon()];
    const name = title();
    for (const body of [
      { kind: 'GROUP', category_id: first.category_id, name },
      { kind: 'CATEGORY', name },
    ]) {
      const responses = await Promise.all([
        first.suggest(body),
        first.suggest({ ...body, name: name.toUpperCase() }),
      ]);
      expect(responses.map(answer).sort()).toEqual([
        [201, undefined],
        [409, 'ALREADY_SUGGESTED'],
      ]);
      expect((await second.suggest(body)).status).toBe(201);
    }
    // After an answer the same can be suggested again.
    await api.db.manager.update(
      CatalogSuggestion,
      { business_id: first.business.id, kind: 'CATEGORY' },
      { status: 'REJECTED', reason: 'No', decided_at: new Date() },
    );
    expect((await first.suggest({ kind: 'CATEGORY', name })).status).toBe(201);
  });

  it('keeps at most 10 pending, also with parallel requests', async () => {
    const { suggest, list } = await salon();
    const next = () => suggest({ kind: 'CATEGORY', name: title() });
    for (let i = 0; i < 9; i++) expect((await next()).status).toBe(201);
    const responses = await Promise.all([next(), next()]);
    expect(responses.map(answer).sort()).toEqual([
      [201, undefined],
      [409, 'TOO_MANY_SUGGESTIONS'],
    ]);
    expect(await list()).toHaveLength(10);
  });
});

describe('GET /businesses/:id/catalog-suggestions', () => {
  it('returns the own suggestions with their answers, newest first', async () => {
    const { suggest, list, category_id, business } = await salon();
    const other = await salon();
    await other.suggest({ kind: 'CATEGORY', name: title() });
    const group = await make.group();
    const add = async (
      body: { kind: string; [field: string]: unknown },
      changes: Partial<CatalogSuggestion> = {},
    ) => {
      const { id } = (await suggest(body)).body as View;
      if (changes.status) {
        await api.db.manager.update(CatalogSuggestion, id, { decided_at: new Date(), ...changes });
      }
      return id;
    };
    const rejected = await add(
      { kind: 'CATEGORY', name: title() },
      { status: 'REJECTED', reason: 'Use hair' },
    );
    const approvedGroup = await add(
      { kind: 'GROUP', category_id, name: title() },
      { status: 'APPROVED', result_group_id: group.id },
    );
    const approvedCategory = await add(
      { kind: 'CATEGORY', name: title() },
      { status: 'APPROVED', result_category_id: category_id },
    );
    const pending = await add({ kind: 'CATEGORY', name: title() });

    const found = await list();
    expect(found.map(({ id }) => id)).toEqual([pending, approvedCategory, approvedGroup, rejected]);
    const name = { en: 'Name', ua: 'Назва' };
    expect(found).toMatchObject([
      { status: 'PENDING', result: null },
      { status: 'APPROVED', result: { category: { id: category_id, name }, group: null } },
      {
        status: 'APPROVED',
        result: { category: { id: group.category_id }, group: { id: group.id, name } },
      },
      { status: 'REJECTED', reason: 'Use hair', result: null },
    ]);
    expect(Object.keys(found[0]!)).not.toContain('decided_at');
    expect(business.id).toBeDefined();
  });
});

describe('constraints', () => {
  it('ties the answer to the status and the kind', async () => {
    const { id: business_id, category_id } = await make.business();
    const group = await make.group();
    const decided_at = new Date();
    const insert = (values: Partial<CatalogSuggestion>) =>
      api.db.manager.insert(CatalogSuggestion, {
        business_id,
        kind: 'CATEGORY',
        name: title(),
        ...values,
      });
    for (const wrong of [
      { category_id },
      { kind: 'GROUP' },
      { kind: 'GROUP', category_id, nearest_category_id: category_id },
      { reason: 'Why' },
      { decided_at },
      { status: 'APPROVED', decided_at },
      { status: 'APPROVED', decided_at, result_group_id: group.id },
      { status: 'APPROVED', result_category_id: category_id },
      { status: 'REJECTED', decided_at },
      { status: 'REJECTED', decided_at, reason: 'No', result_category_id: category_id },
    ] as Partial<CatalogSuggestion>[]) {
      await expectSqlState(insert(wrong), '23514');
    }
    await insert({ status: 'APPROVED', decided_at, result_category_id: category_id });
    await insert({ status: 'REJECTED', decided_at, reason: 'No' });
  });
});
