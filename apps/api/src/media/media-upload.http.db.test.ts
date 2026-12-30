import { MAX_GALLERY_IMAGES, MAX_IMAGE_BYTES, type PublicImage } from '@salonhub/shared';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Employee, Media, User } from '../database/entities';
import { type Api, randomIp, startApi } from '../test/http';
import { answer, people } from '../test/people';
import { startR2 } from '../test/r2';
import { inDays, salons } from '../test/salon';

let r2: Awaited<ReturnType<typeof startR2>>;
let api: Api;
let png: Buffer;
beforeAll(async () => {
  r2 = await startR2();
  api = await startApi(r2.env);
  png = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } })
    .png()
    .toBuffer();
});
afterAll(async () => {
  await api?.close();
  await r2?.close();
});
beforeEach(() => {
  r2.files.clear();
  r2.state.broken = false;
});

const salon = salons(() => api);
const { person } = people(() => api);

const send = (
  { token }: { token?: string },
  url: string,
  fields: Record<string, string> = {},
  file: Buffer | null = png,
) => {
  const call = request(api.app.getHttpServer()).post(url).set('X-Forwarded-For', randomIp());
  if (token) call.set('Authorization', `Bearer ${token}`);
  for (const [name, value] of Object.entries(fields)) call.field(name, value);
  return file ? call.attach('file', file, 'photo.png') : call;
};
const of = (owner_type: string, owner_id: string, kind = 'GALLERY') => ({
  owner_type,
  owner_id,
  kind,
});
const keys = () => [...r2.files.keys()];

describe('images of a business', () => {
  it('are stored, listed in order and removed with their files', async () => {
    const { user, business, url } = await salon();
    const owner = of('BUSINESS', business.id);
    const first = await send(user, `${url}/media`, owner);
    expect(first.status).toBe(201);
    const image = first.body as PublicImage;
    expect(Object.keys(image).sort()).toEqual(['id', 'kind', 'storage_key', 'variants']);
    expect(image.storage_key).toMatch(new RegExp(`^business/${business.id}/[\\w-]+\\.webp$`));
    expect(keys()).toEqual([image.storage_key]);
    const second = (await send(user, `${url}/media`, owner)).body as PublicImage;

    const list = async () =>
      (
        (await user.get(`${url}/media?owner_type=BUSINESS&owner_id=${business.id}`))
          .body as PublicImage[]
      ).map(({ id }) => id);
    expect(await list()).toEqual([image.id, second.id]);
    expect((await user.delete(`${url}/media/${image.id}`)).status).toBe(204);
    expect(await list()).toEqual([second.id]);
    expect(keys()).toEqual([second.storage_key]);
    expect((await user.delete(`${url}/media/${image.id}`)).status).toBe(404);
  });

  it('replace the logo together with its file', async () => {
    const { user, business, url } = await salon();
    const logo = of('BUSINESS', business.id, 'LOGO');
    await send(user, `${url}/media`, logo);
    const { body } = await send(user, `${url}/media`, logo);
    expect(keys()).toEqual([(body as PublicImage).storage_key]);
  });

  it('leave no file when a photo is over the limit', async () => {
    const { user, business, url } = await salon();
    const photo = { ...of('BUSINESS', business.id), kind: 'GALLERY' as const };
    await api.db.manager.insert(
      Media,
      Array.from({ length: MAX_GALLERY_IMAGES }, (_, sort) => ({
        ...photo,
        owner_type: 'BUSINESS' as const,
        storage_key: `${sort}`,
        sort,
      })),
    );
    expect(answer(await send(user, `${url}/media`, photo))).toEqual([409, 'TOO_MANY_IMAGES']);
    expect(keys()).toEqual([]);
  });

  it('are changed by managers, and read by all staff', async () => {
    const { business, url, procedure, employee, colleague, manager } = await salon();
    const media = `${url}/media`;
    const owner = await api.db.manager.findOneByOrFail(Employee, {
      business_id: business.id,
      role: 'OWNER',
    });
    const stranger = await person();
    expect((await send(manager, media, of('PROCEDURE', procedure.id))).status).toBe(201);
    const avatar = await send(manager, media, of('EMPLOYEE', employee.id, 'AVATAR'));
    expect(avatar.status).toBe(201);
    const stored = keys();
    expect((await send(manager, media, of('EMPLOYEE', owner.id, 'AVATAR'))).status).toBe(403);
    expect((await send(colleague, media, of('PROCEDURE', procedure.id))).status).toBe(403);
    expect((await send(stranger, media, of('BUSINESS', business.id))).status).toBe(404);
    expect((await send({}, media, of('BUSINESS', business.id))).status).toBe(401);
    const { id } = avatar.body as PublicImage;
    expect((await colleague.delete(`${media}/${id}`)).status).toBe(403);
    expect(keys()).toEqual(stored);

    const query = `${media}?owner_type=EMPLOYEE&owner_id=${employee.id}`;
    expect((await colleague.get(query)).body).toEqual([avatar.body]);
    expect((await stranger.get(query)).status).toBe(404);
  });

  it('never reach another business', async () => {
    const [mine, other] = [await salon(), await salon()];
    const media = `${mine.url}/media`;
    for (const fields of [
      of('BUSINESS', other.business.id),
      of('PROCEDURE', other.procedure.id),
      of('EMPLOYEE', other.employee.id, 'AVATAR'),
    ]) {
      expect((await send(mine.user, media, fields)).status).toBe(404);
    }
    const { body } = await send(
      other.user,
      `${other.url}/media`,
      of('PROCEDURE', other.procedure.id),
    );
    expect((await mine.user.delete(`${media}/${(body as PublicImage).id}`)).status).toBe(404);
    expect(keys()).toHaveLength(1);
  });

  it('are refused when the request is wrong', async () => {
    const { user, business, url } = await salon();
    const media = `${url}/media`;
    const owner = of('BUSINESS', business.id);
    expect(answer(await send(user, media, { ...owner, kind: 'AVATAR' }))).toEqual([
      400,
      'VALIDATION_FAILED',
    ]);
    expect(answer(await send(user, media, owner, null))).toEqual([422, 'IMAGE_REQUIRED']);
    expect(answer(await send(user, media, owner, Buffer.from('text')))).toEqual([
      422,
      'IMAGE_NOT_SUPPORTED',
    ]);
    const large = Buffer.alloc(MAX_IMAGE_BYTES + 1);
    expect(answer(await send(user, media, owner, large))).toEqual([413, 'IMAGE_TOO_LARGE']);
    expect(keys()).toEqual([]);
  });

  it('leave no record when the storage fails', async () => {
    const { user, business, url } = await salon();
    r2.state.broken = true;
    expect(answer(await send(user, `${url}/media`, of('BUSINESS', business.id)))).toEqual([
      503,
      'IMAGE_STORAGE_UNAVAILABLE',
    ]);
    expect(await api.db.manager.existsBy(Media, { owner_id: business.id })).toBe(false);
  });

  it('lose their files with the procedure, the employee and the business', async () => {
    const { user, business, url, procedure, employee } = await salon();
    const add = async (fields: ReturnType<typeof of>) =>
      expect((await send(user, `${url}/media`, fields)).status).toBe(201);
    await add(of('PROCEDURE', procedure.id));
    expect((await user.delete(`${url}/procedures/${procedure.id}`)).status).toBe(204);
    expect(keys()).toEqual([]);
    await add(of('EMPLOYEE', employee.id, 'AVATAR'));
    expect((await user.delete(`${url}/employees/${employee.id}`)).status).toBe(204);
    expect(keys()).toEqual([]);
    await add(of('BUSINESS', business.id, 'COVER'));
    expect((await user.delete(url)).status).toBe(204);
    expect(keys()).toEqual([]);
  });

  it('keep their files with a procedure that is kept for its history', async () => {
    const { user, url, procedure, visit } = await salon();
    await send(user, `${url}/media`, of('PROCEDURE', procedure.id));
    await visit(inDays(-3));
    expect((await user.delete(`${url}/procedures/${procedure.id}`)).status).toBe(204);
    expect(keys()).toHaveLength(1);
  });
});

describe('the own avatar', () => {
  const url = '/users/me/media';
  const avatarOf = async (id: string) =>
    (await api.db.manager.findOneByOrFail(User, { id })).avatar;

  it('is set, replaced and removed', async () => {
    const user = await person();
    expect((await user.get(url)).body).toEqual([]);
    await send(user, url);
    const { status, body } = await send(user, url);
    const image = body as PublicImage;
    expect([status, image.kind]).toEqual([201, 'AVATAR']);
    expect(await avatarOf(user.id)).toBe(image.id);
    expect((await user.get(url)).body).toEqual([image]);
    expect(keys()).toEqual([image.storage_key]);

    const other = await person();
    expect((await other.delete(`${url}/${image.id}`)).status).toBe(404);
    expect((await user.delete(`${url}/${image.id}`)).status).toBe(204);
    expect(await avatarOf(user.id)).toBeNull();
    expect(keys()).toEqual([]);
  });

  it('is one also after two uploads at the same time', async () => {
    const user = await person();
    const answers = await Promise.all([send(user, url), send(user, url)]);
    expect(answers.map(({ status }) => status)).toEqual([201, 201]);
    expect(keys()).toHaveLength(1);
  });

  it('is removed with the account, and needs a signed-in user', async () => {
    const user = await person();
    await send(user, url);
    expect((await user.delete('/users/me')).status).toBe(204);
    expect(keys()).toEqual([]);
    expect((await send({}, url)).status).toBe(401);
  });
});
