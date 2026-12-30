import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Media, Procedure } from '../database/entities';
import { expectSqlState } from '../test/database';
import { type Api, startApi } from '../test/http';
import { inDays, salons } from '../test/salon';
import { MediaService } from './media.service';

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const salon = salons(() => api);
const attach = (owner_id: string, storage_key: string, sort = 0) =>
  api.app.get(MediaService).attach({
    owner_type: 'PROCEDURE',
    owner_id,
    kind: 'GALLERY',
    storage_key,
    variants: [],
    sort,
  });
const images = (owner_id: string) =>
  api.db.manager.find(Media, {
    where: { owner_type: 'PROCEDURE', owner_id },
    order: { sort: 'ASC' },
  });
const insert = (owner_id: string, sort: number) =>
  api.db.manager.insert(Media, {
    owner_type: 'PROCEDURE',
    owner_id,
    kind: 'GALLERY',
    storage_key: 'key',
    sort,
  });

describe('images of a procedure', () => {
  it('take the first free place, up to three', async () => {
    const { procedure } = await salon();
    // The sent place does not matter.
    for (const key of ['a', 'b', 'c']) await attach(procedure.id, key, 7);
    expect((await images(procedure.id)).map((item) => [item.storage_key, item.sort])).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ]);
    await expect(attach(procedure.id, 'd')).rejects.toMatchObject({
      status: 409,
      response: { code: 'TOO_MANY_IMAGES' },
    });
    expect(await images(procedure.id)).toHaveLength(3);
    await api.db.manager.delete(Media, { owner_id: procedure.id, sort: 1 });
    expect((await attach(procedure.id, 'e')).sort).toBe(1);
  });

  it('are at most three when two are attached at the same time', async () => {
    const { procedure } = await salon();
    await attach(procedure.id, 'a');
    await attach(procedure.id, 'b');
    const results = await Promise.allSettled(['c', 'd'].map((key) => attach(procedure.id, key)));
    expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await images(procedure.id)).toHaveLength(3);
  });

  it('are limited by the database too', async () => {
    const { procedure } = await salon();
    await expectSqlState(insert(procedure.id, 3), '23514');
    await insert(procedure.id, 0);
    await insert(procedure.id, 1);
    await expectSqlState(insert(procedure.id, 1), '23P01');
    const cover = { owner_type: 'PROCEDURE' as const, kind: 'COVER' as const, storage_key: 'x' };
    await expectSqlState(
      api.db.manager.insert(Media, { ...cover, owner_id: procedure.id }),
      '23514',
    );
    const [first, second] = await images(procedure.id);
    await api.db.transaction(async (manager) => {
      await manager.query('SET CONSTRAINTS media_procedure_place DEFERRED');
      await manager.update(Media, first!.id, { sort: 1 });
      await manager.update(Media, second!.id, { sort: 0 });
    });
    expect((await images(procedure.id)).map(({ id }) => id)).toEqual([second!.id, first!.id]);
  });

  it('are refused for a procedure that does not exist or was removed', async () => {
    const { procedure } = await salon();
    await api.db.manager.update(Procedure, procedure.id, {
      status: 'INACTIVE',
      deleted_at: new Date(),
    });
    await expect(attach(procedure.id, 'a')).rejects.toMatchObject({ status: 404 });
  });
});

describe('removal', () => {
  it('of a procedure or business without history removes the images', async () => {
    const { user, url, procedure } = await salon();
    await attach(procedure.id, 'a');
    expect((await user.delete(`${url}/procedures/${procedure.id}`)).status).toBe(204);
    expect(await images(procedure.id)).toEqual([]);

    const second = await salon();
    await attach(second.procedure.id, 'a');
    expect((await second.user.delete(second.url)).status).toBe(204);
    expect(await images(second.procedure.id)).toEqual([]);
  });

  it('of a procedure with a visit keeps them', async () => {
    const { user, url, procedure, visit } = await salon();
    await attach(procedure.id, 'a');
    await visit(inDays(-3));
    expect((await user.delete(`${url}/procedures/${procedure.id}`)).status).toBe(204);
    expect(await images(procedure.id)).toHaveLength(1);
  });

  it('of a business never leaves an image that is attached at the same time', async () => {
    for (let round = 0; round < 5; round++) {
      const { user, url, procedure } = await salon();
      await Promise.all([user.delete(url), attach(procedure.id, 'a').catch(() => null)]);
      expect(await images(procedure.id)).toEqual([]);
    }
  });
});

describe('uploading', () => {
  it('is refused while no storage is configured', async () => {
    const { user } = await salon();
    const response = await user.post('/users/me/media');
    expect([response.status, response.body.code]).toEqual([503, 'IMAGE_STORAGE_UNAVAILABLE']);
  });
});
