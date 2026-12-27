import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { Business } from '../database/entities';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const make = factories(() => api.db);
const { person } = people(() => api);
const saved = { is_favorite: true };
const notSaved = { is_favorite: false };

it('saves, reports and removes only the own favorite', async () => {
  const [user, other] = [await person(), await person()];
  const url = `/favorites/${(await make.business({ status: 'PUBLISHED' })).id}`;
  expect((await user.get(url)).body).toEqual(notSaved);
  // Saving twice has no extra effect.
  for (let i = 0; i < 2; i++) expect((await user.put(url)).status).toBe(204);
  expect((await user.get(url)).body).toEqual(saved);
  expect((await other.get(url)).body).toEqual(notSaved);
  expect((await other.delete(url)).status).toBe(204);
  expect((await user.get(url)).body).toEqual(saved);
  for (let i = 0; i < 2; i++) expect((await user.delete(url)).status).toBe(204);
  expect((await user.get(url)).body).toEqual(notSaved);
});

it('needs a session', async () => {
  for (const method of ['get', 'put', 'delete'] as const) {
    expect((await api.send(method, `/favorites/${randomUUID()}`)).status).toBe(401);
  }
});

it('refuses a business that is not public', async () => {
  const user = await person();
  const { id } = await make.business({ status: 'HIDDEN' });
  expect(answer(await user.put(`/favorites/${id}`))).toEqual([409, 'BUSINESS_NOT_PUBLISHED']);
  expect((await user.put(`/favorites/${randomUUID()}`)).status).toBe(404);
  // A saved one stays saved while it is hidden, and can be removed.
  await api.db.manager.update(Business, id, { status: 'PUBLISHED' });
  await user.put(`/favorites/${id}`);
  await api.db.manager.update(Business, id, { status: 'HIDDEN' });
  expect((await user.get(`/favorites/${id}`)).body).toEqual(saved);
  expect((await user.delete(`/favorites/${id}`)).status).toBe(204);
});
