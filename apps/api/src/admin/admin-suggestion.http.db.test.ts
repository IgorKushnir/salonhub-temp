import {
  type AdminSuggestion,
  AdminSuggestionSchema,
  type CatalogSuggestion as SuggestionView,
  type Paginated,
} from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Appointment,
  Business,
  CatalogSuggestion,
  Category,
  Procedure,
  ProcedureGroup,
} from '../database/entities';
import { otherGroup } from '../database/seed-data';
import { uniqueSlug } from '../test/database';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';

let api: Api;
const make = factories(() => api.db);
const { admin, owner } = people(() => api);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

type Person = Awaited<ReturnType<typeof admin>>;
type Tree = { id: string; slug: string; groups: { id: string; slug: string; name: string }[] }[];

const NAME = { en: 'Japanese manicure', ua: 'Японський манікюр' };
const add = (slug = uniqueSlug('added'), name: object = NAME) => ({ action: 'ADD', name, slug });
const decide = (user: Person, id: string, decision: object) =>
  user.post(`/admin/catalog-suggestions/${id}/decision`, decision);
const stored = (id: string) => api.db.manager.findOneByOrFail(CatalogSuggestion, { id });
const groupsOf = (category_id: string) =>
  api.db.manager.find(ProcedureGroup, {
    where: { category_id },
    order: { sort: 'ASC', slug: 'ASC' },
  });
const catalog = async () => (await api.send('get', '/catalog?locale=en')).body as Tree;

/** A business in a category with the group `other` that has suggested something. */
async function suggested(kind: 'GROUP' | 'CATEGORY' = 'GROUP', values: object = {}) {
  const { user, business, url } = await owner();
  const { category_id } = business;
  const { id: other_id } = await api.db.manager.save(
    api.db.manager.create(ProcedureGroup, { ...otherGroup, category_id }),
  );
  const response = await user.post(`${url}/catalog-suggestions`, {
    kind,
    name: uniqueSlug('Лазер'),
    [kind === 'GROUP' ? 'category_id' : 'nearest_category_id']: category_id,
    ...values,
  });
  expect(response.status).toBe(201);
  const { id } = response.body as SuggestionView;
  const view = async () => {
    const list = (await user.get(`${url}/catalog-suggestions`)).body as SuggestionView[];
    return list.find((item) => item.id === id);
  };
  /** Saves a procedure that waits for the suggestion. */
  const wait = async (changes: object = {}) => {
    const response = await user.post(`${url}/procedures`, {
      suggestion_id: id,
      name: 'Laser',
      duration_min: 30,
      price_type: 'FREE',
      ...changes,
    });
    expect(response.status).toBe(201);
    return (response.body as { id: string }).id;
  };
  return { user, business, url, category_id, other_id, id, view, wait };
}

async function waiting(user: Person, ids: string[]) {
  const items: AdminSuggestion[] = [];
  for (let page = 1; ; page++) {
    const response = await user.get(`/admin/catalog-suggestions?page=${page}&page_size=50`);
    const list = (response.body as Paginated<AdminSuggestion>).items;
    if (!list.length) return items.filter((item) => ids.includes(item.id));
    items.push(...list);
  }
}

describe('GET /admin/catalog-suggestions', () => {
  it('lists what waits, the oldest first, without deleted businesses', async () => {
    const user = await admin();
    const [first, second, answered, deleted] = [
      await suggested(),
      await suggested(),
      await suggested(),
      await suggested(),
    ];
    const old = { created_at: new Date('2020-01-01') };
    await api.db.manager.update(CatalogSuggestion, second.id, old);
    await decide(user, answered.id, { action: 'REJECT', reason: 'No' });
    const hidden = { status: 'HIDDEN' as const, deleted_at: new Date() };
    await api.db.manager.update(Business, deleted.business.id, hidden);
    const ids = [first, second, answered, deleted].map(({ id }) => id);
    expect((await waiting(user, ids)).map(({ id }) => id)).toEqual([second.id, first.id]);
    expect((await decide(user, deleted.id, add())).status).toBe(404);

    const page = await user.get('/admin/catalog-suggestions?page_size=1');
    expect(page.body).toMatchObject({ page: 1, page_size: 1, items: [{ id: second.id }] });
    expect((page.body as Paginated<unknown>).total).toBeGreaterThanOrEqual(2);
  });

  it('contains exactly the agreed fields', async () => {
    const user = await admin();
    const { id, business, category_id, user: boss } = await suggested('GROUP', { comment: 'New' });
    const [item] = await waiting(user, [id]);
    expect(AdminSuggestionSchema.parse(item)).toEqual(item);
    expect(item).toEqual({
      id,
      kind: 'GROUP',
      name: expect.any(String) as string,
      comment: 'New',
      category: { id: category_id, name: { en: 'Name', ua: 'Назва' } },
      nearest_category: null,
      created_at: expect.any(String) as string,
      business: { name: business.name },
    });
    const text = JSON.stringify(item);
    for (const secret of [boss.id, boss.email, business.id]) expect(text).not.toContain(secret);
  });

  it('names the closest category of a suggested one, when there is one', async () => {
    const user = await admin();
    const [asked, older] = [await suggested('CATEGORY'), await suggested('CATEGORY')];
    await api.db.manager.update(CatalogSuggestion, older.id, { nearest_category_id: null });
    expect(await waiting(user, [asked.id, older.id])).toMatchObject([
      { category: null, nearest_category: { id: asked.category_id } },
      { category: null, nearest_category: null },
    ]);
    expect((await decide(user, older.id, add())).status).toBe(204);
  });

  it('is closed to a business owner, like the answer', async () => {
    const { user, id } = await suggested();
    expect((await user.get('/admin/catalog-suggestions')).status).toBe(403);
    expect((await decide(user, id, add())).status).toBe(403);
    expect((await stored(id)).status).toBe('PENDING');
  });
});

describe('adding a suggestion', () => {
  it('creates a group for everyone, before "other"', async () => {
    const user = await admin();
    const { id, category_id, view } = await suggested();
    const slugs = [uniqueSlug('first'), uniqueSlug('a-second')];
    expect((await decide(user, id, add(slugs[0]))).status).toBe(204);
    const next = await owner({ category_id });
    const response = await next.user.post(`${next.url}/catalog-suggestions`, {
      kind: 'GROUP',
      category_id,
      name: 'Second',
    });
    await decide(user, (response.body as SuggestionView).id, add(slugs[1]));

    const groups = (await catalog()).find((category) => category.id === category_id)!.groups;
    expect(groups.map(({ slug }) => slug)).toEqual([...slugs, 'other']);
    expect(groups[0]?.name).toBe(NAME.en);
    expect(await view()).toMatchObject({
      status: 'APPROVED',
      result: { category: { id: category_id }, group: { id: groups[0]?.id, name: NAME } },
    });
    expect(await stored(id)).toMatchObject({
      decided_by: user.id,
      decided_at: expect.any(Date) as Date,
      result_group_id: groups[0]?.id,
    });
  });

  it('creates a category at the end with a usable group "other"', async () => {
    const user = await admin();
    const { user: boss, url, id, view } = await suggested('CATEGORY');
    const slug = uniqueSlug('category');
    expect((await decide(user, id, add(slug))).status).toBe(204);
    const category = await api.db.manager.findOneByOrFail(Category, { slug });
    const highest = await api.db.manager.maximum(Category, 'sort', {});
    expect(category).toMatchObject({ name: NAME, is_active: true, sort: highest });
    const groups = await groupsOf(category.id);
    expect(groups).toMatchObject([{ ...otherGroup, is_active: true }]);
    expect(await view()).toMatchObject({
      status: 'APPROVED',
      result: { category: { id: category.id }, group: null },
    });
    const procedure = {
      group_id: groups[0]!.id,
      name: 'New',
      duration_min: 30,
      price_type: 'FREE',
    };
    expect((await boss.post(`${url}/procedures`, procedure)).status).toBe(201);
  });

  it('gives different places to two categories added at once', async () => {
    const user = await admin();
    const suggestions = [await suggested('CATEGORY'), await suggested('CATEGORY')];
    const slugs = suggestions.map(() => uniqueSlug('category'));
    await Promise.all(suggestions.map(({ id }, index) => decide(user, id, add(slugs[index]))));
    const added = await Promise.all(
      slugs.map((slug) => api.db.manager.findOneByOrFail(Category, { slug })),
    );
    expect(added[0]?.sort).not.toBe(added[1]?.sort);
  });

  it('refuses a missing name and a wrong slug', async () => {
    const user = await admin();
    const { id, category_id } = await suggested();
    for (const decision of [add('ok', { en: 'Laser', ua: ' ' }), add('Laser hair'), {}]) {
      expect(answer(await decide(user, id, decision))).toEqual([400, 'VALIDATION_FAILED']);
    }
    expect((await stored(id)).status).toBe('PENDING');
    expect(await groupsOf(category_id)).toHaveLength(1);
  });

  it('refuses a taken slug and leaves the suggestion waiting', async () => {
    const user = await admin();
    const [group, category] = [await suggested(), await suggested('CATEGORY')];
    const taken = await make.category();
    expect(answer(await decide(user, group.id, add('other')))).toEqual([409, 'SLUG_TAKEN']);
    expect(answer(await decide(user, category.id, add(taken.slug)))).toEqual([409, 'SLUG_TAKEN']);
    for (const { id } of [group, category]) {
      expect(await stored(id)).toMatchObject({ status: 'PENDING', decided_by: null });
    }
    // The slug of a group is unique only inside its category.
    expect((await decide(user, group.id, add(taken.slug))).status).toBe(204);
  });

  it('refuses a group of a category that was switched off', async () => {
    const user = await admin();
    const { id, category_id } = await suggested();
    await api.db.manager.update(Category, category_id, { is_active: false });
    const response = await decide(user, id, add());
    expect(answer(response)).toEqual([422, 'CATEGORY_NOT_AVAILABLE']);
    expect((await stored(id)).status).toBe('PENDING');
  });
});

describe('pointing to an existing entry', () => {
  it('answers with a group, also of another category, and adds nothing', async () => {
    const user = await admin();
    const { id, category_id, view } = await suggested();
    const group = await make.group();
    const before = await groupsOf(category_id);
    const response = await decide(user, id, { action: 'USE_EXISTING', target_id: group.id });
    expect(response.status).toBe(204);
    expect(await view()).toMatchObject({
      status: 'APPROVED',
      result: { category: { id: group.category_id }, group: { id: group.id } },
    });
    expect(await groupsOf(category_id)).toEqual(before);
  });

  it('answers a category with a category', async () => {
    const user = await admin();
    const { id, category_id } = await suggested('CATEGORY');
    await decide(user, id, { action: 'USE_EXISTING', target_id: category_id });
    expect(await stored(id)).toMatchObject({
      status: 'APPROVED',
      result_category_id: category_id,
      result_group_id: null,
    });
  });

  it('refuses the other kind, inactive and unknown entries', async () => {
    const user = await admin();
    const [group, category] = [await suggested(), await suggested('CATEGORY')];
    const [inactive, hidden] = [await make.group(), await make.group()];
    await api.db.manager.update(ProcedureGroup, inactive.id, { is_active: false });
    await api.db.manager.update(Category, hidden.category_id, { is_active: false });
    const attempts = [
      [group.id, group.category_id],
      [group.id, inactive.id],
      [group.id, hidden.id],
      [group.id, user.id],
      [category.id, (await make.group()).id],
      [category.id, hidden.category_id],
    ] as const;
    for (const [id, target_id] of attempts) {
      const response = await decide(user, id, { action: 'USE_EXISTING', target_id });
      expect(answer(response)).toEqual([422, 'RESULT_NOT_AVAILABLE']);
    }
    expect((await stored(group.id)).status).toBe('PENDING');
  });
});

describe('rejecting a suggestion', () => {
  it('needs a reason, which the business reads', async () => {
    const user = await admin();
    const { id, view } = await suggested();
    for (const reason of [undefined, '  ', 'a'.repeat(501)]) {
      expect((await decide(user, id, { action: 'REJECT', reason })).status).toBe(400);
    }
    expect((await stored(id)).status).toBe('PENDING');
    const reason = 'Use the group Manicure';
    expect((await decide(user, id, { action: 'REJECT', reason })).status).toBe(204);
    const answered = await view();
    expect(answered).toMatchObject({ status: 'REJECTED', reason, result: null });
    expect(JSON.stringify(answered)).not.toContain(user.id);
  });
});

describe('procedures that wait for the answer', () => {
  const placed = async (id: string) => {
    const { group_id, suggestion_id } = await api.db.manager.findOneByOrFail(Procedure, { id });
    return { group_id, suggestion_id };
  };

  it('move to an added group, whatever their status, and no others do', async () => {
    const user = await admin();
    const { id, business, other_id, wait, url, user: boss, view } = await suggested();
    const waits = [await wait(), await wait(), await wait()];
    await boss.patch(`${url}/procedures/${waits[1]}`, { status: 'INACTIVE' });
    const hidden = { status: 'INACTIVE' as const, deleted_at: new Date() };
    await api.db.manager.update(Procedure, waits[2]!, hidden);
    const unrelated = await make.procedure(business.id, { group_id: other_id });
    expect((await decide(user, id, add())).status).toBe(204);
    const group_id = (await view())!.result!.group!.id;
    for (const procedure of waits) {
      expect(await placed(procedure)).toEqual({ group_id, suggestion_id: null });
    }
    expect((await placed(unrelated.id)).group_id).toBe(other_id);
    const { body } = await boss.get(`${url}/procedures/${waits[0]}`);
    expect(body).toMatchObject({ status: 'ACTIVE', group: { id: group_id }, suggestion: null });
  });

  it('move to an existing group of another category', async () => {
    const user = await admin();
    const { id, wait, url, user: boss } = await suggested();
    const procedure = await wait();
    const group = await make.group();
    await decide(user, id, { action: 'USE_EXISTING', target_id: group.id });
    expect((await boss.get(`${url}/procedures/${procedure}`)).body).toMatchObject({
      group: { id: group.id },
      category: { id: group.category_id },
    });
  });

  it('move to the group "other" of a category, added or existing', async () => {
    const user = await admin();
    const [added, existing] = [await suggested('CATEGORY'), await suggested('CATEGORY')];
    const [first, second] = [await added.wait(), await existing.wait()];
    await decide(user, added.id, add());
    const category = (await added.view())!.result!.category;
    const [other] = await groupsOf(category.id);
    expect(await placed(first)).toEqual({ group_id: other!.id, suggestion_id: null });

    await decide(user, existing.id, { action: 'USE_EXISTING', target_id: category.id });
    expect(await placed(second)).toEqual({ group_id: other!.id, suggestion_id: null });
  });

  it('stay when the category of the answer has no group "other"', async () => {
    const user = await admin();
    const { id, other_id, wait } = await suggested('CATEGORY');
    const procedure = await wait();
    const target_id = (await make.category()).id;
    const response = await decide(user, id, { action: 'USE_EXISTING', target_id });
    expect(answer(response)).toEqual([422, 'RESULT_NOT_AVAILABLE']);
    expect((await stored(id)).status).toBe('PENDING');
    expect(await placed(procedure)).toEqual({ group_id: other_id, suggestion_id: id });
  });

  it('stay when the answer is refused', async () => {
    const user = await admin();
    const { id, other_id, wait } = await suggested();
    const procedure = await wait();
    expect(answer(await decide(user, id, add('other')))).toEqual([409, 'SLUG_TAKEN']);
    expect(await placed(procedure)).toEqual({ group_id: other_id, suggestion_id: id });
  });

  it('stay active in "other" after a rejection, with the reason', async () => {
    const user = await admin();
    const { id, other_id, wait, url, user: boss } = await suggested();
    const procedure = await wait();
    await decide(user, id, { action: 'REJECT', reason: 'Too rare' });
    expect((await boss.get(`${url}/procedures/${procedure}`)).body).toMatchObject({
      status: 'ACTIVE',
      group_id: other_id,
      suggestion: { id, status: 'REJECTED', reason: 'Too rare' },
    });
  });

  it('are found by the name of the new group, and visits stay as they were', async () => {
    const user = await admin();
    const { id, business, wait } = await suggested();
    const procedure = await api.db.manager.findOneByOrFail(Procedure, { id: await wait() });
    const visit = await make.appointment(
      {
        business: await api.db.manager.findOneByOrFail(Business, { id: business.id }),
        employee: await make.employee(business.id),
        procedure,
        client: await make.client(business.id),
      },
      new Date(Date.now() + 86_400_000).toISOString(),
    );
    const row = () => api.db.manager.findOneByOrFail(Appointment, { id: visit.id });
    const before = await row();
    const finds = async () =>
      (
        (await api.db.query(
          `SELECT 1 FROM business_search
           WHERE business_id = $1 AND words @@ CAST('''japanese'':*' AS tsquery)`,
          [business.id],
        )) as unknown[]
      ).length > 0;
    expect(await finds()).toBe(false);
    await decide(user, id, add());
    expect(await finds()).toBe(true);
    expect(await row()).toEqual(before);
  });

  it('are moved also when they are saved at the same moment', async () => {
    const user = await admin();
    for (let round = 0; round < 5; round++) {
      const { id, other_id, business, url, user: boss, view } = await suggested();
      const existing = await make.procedure(business.id, { group_id: other_id });
      const body = { suggestion_id: id, name: 'New', duration_min: 30, price_type: 'FREE' };
      const [created, updated, decided] = await Promise.all([
        boss.post(`${url}/procedures`, body),
        boss.patch(`${url}/procedures/${existing.id}`, { suggestion_id: id }),
        decide(user, id, add()),
      ]);
      expect([created.status, updated.status, decided.status]).toEqual([201, 200, 204]);
      const expected = { group_id: (await view())!.result!.group!.id, suggestion_id: null };
      expect(await placed((created.body as { id: string }).id)).toEqual(expected);
      expect(await placed(existing.id)).toEqual(expected);
    }
  });
});

describe('answering twice', () => {
  it('is refused, also at the same moment', async () => {
    const [first, second] = await Promise.all([admin(), admin()]);
    const { id, category_id } = await suggested();
    const responses = await Promise.all([decide(first, id, add()), decide(second, id, add())]);
    expect(responses.map(answer).sort()).toEqual([
      [204, undefined],
      [409, 'SUGGESTION_DECIDED'],
    ]);
    expect(await groupsOf(category_id)).toHaveLength(2);
    const late = await decide(first, id, { action: 'REJECT', reason: 'No' });
    expect(answer(late)).toEqual([409, 'SUGGESTION_DECIDED']);
    expect((await decide(first, first.id, add())).status).toBe(404);
  });

  it('keeps the answer when the admin deletes the account', async () => {
    const user = await admin();
    const { id } = await suggested();
    await decide(user, id, { action: 'REJECT', reason: 'No' });
    expect((await user.delete('/users/me')).status).toBe(204);
    expect(await stored(id)).toMatchObject({ status: 'REJECTED', decided_by: null });
  });
});
