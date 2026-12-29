import { afterAll, beforeAll, expect, it } from 'vitest';
import { Business } from '../database/entities';
import { onlineSalons } from '../test/booking';
import { type Api, startApi } from '../test/http';
import { people } from '../test/people';

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const salon = onlineSalons(() => api);
const { person } = people(() => api);

it('needs a session', async () => {
  expect((await api.send('get', '/me/favorites')).status).toBe(401);
});

it('lists the own saved public businesses as cards, the last saved first', async () => {
  const [user, other] = [await person(), await person()];
  const [first, second] = [(await salon()).business, (await salon()).business];
  for (const { id } of [first, second]) await user.put(`/favorites/${id}`);

  const list = (await user.get('/me/favorites')).body;
  expect(list.total).toBe(2);
  expect(list.items.map((card: { id: string }) => card.id)).toEqual([second.id, first.id]);
  expect(list.items[0]).toMatchObject({ slug: second.slug, name: second.name });
  const next = (await user.get('/me/favorites?page=2&page_size=1')).body;
  expect(next.items.map((card: { id: string }) => card.id)).toEqual([first.id]);
  expect((await other.get('/me/favorites')).body).toMatchObject({ items: [], total: 0 });

  // A hidden one is left out until it is public again.
  await api.db.manager.update(Business, first.id, { status: 'HIDDEN' });
  expect((await user.get('/me/favorites')).body.total).toBe(1);
});
