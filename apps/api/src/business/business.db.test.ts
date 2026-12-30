import { BusinessQuerySchema, BusinessSchema, CreateBusinessSchema } from '@salonhub/shared';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Business,
  BusinessLocation,
  BusinessWorkingHour,
  District,
  Employee,
  Media,
  ModerationEvent,
  User,
} from '../database/entities';
import { DisabledImageStorage } from '../media/image-storage';
import { MediaService } from '../media/media.service';
import { NotificationService } from '../notification/notification.service';
import { connect, expectSqlState, uniqueSlug } from '../test/database';
import { factories } from '../test/factories';
import { BusinessAccessService } from './business-access.service';
import { BusinessService } from './business.service';
import { PublicBusinessService } from './public-business.service';
import { ProcedureService } from '../procedure/procedure.service';

let db: DataSource;
const make = factories(() => db);
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db?.destroy());

const KYIV = { lng: 30.5234, lat: 50.4501 };
const locate = (business_id: string, city_id: string, geo = KYIV, district_id?: string) =>
  db.manager.save(
    db.manager.create(BusinessLocation, {
      business_id,
      city_id,
      district_id,
      geo,
      address: 'Main 1',
    }),
  );

describe('business constraints', () => {
  it('keeps the slug unique and the name required', async () => {
    const { slug } = await make.business();
    await expectSqlState(make.business({ slug }), '23505');
    await expectSqlState(make.business({ name: null as never }), '23502');
  });

  it('allows one location per business, with a district of its city', async () => {
    const [business, city, other] = await Promise.all([make.business(), make.city(), make.city()]);
    const district = await db.manager.save(
      db.manager.create(District, { city_id: other.id, slug: 'center', name: other.name }),
    );
    await expectSqlState(locate(business.id, city.id, KYIV, district.id), '23503');
    const saved = await locate(business.id, other.id, KYIV, district.id);
    const location = await db.manager.findOneByOrFail(BusinessLocation, { id: saved.id });
    expect(location.geo).toEqual(KYIV);
    expect(location.district_id).toBe(district.id);
    await expectSqlState(locate(business.id, city.id), '23505');
  });

  it('allows the same district slug only in different cities', async () => {
    const [a, b] = await Promise.all([make.city(), make.city()]);
    const add = (city_id: string) =>
      db.manager.insert(District, { city_id, slug: 'center', name: a.name });
    await add(a.id);
    await add(b.id);
    await expectSqlState(add(a.id), '23505');
  });

  it('allows one working-hours entry per weekday, with local times', async () => {
    const { id: business_id } = await make.business();
    const monday = { business_id, weekday: 1, opens_at: '09:00', closes_at: '18:00' };
    await db.manager.insert(BusinessWorkingHour, monday);
    expect(await db.manager.findOneBy(BusinessWorkingHour, { business_id })).toMatchObject(monday);
    await expectSqlState(db.manager.insert(BusinessWorkingHour, monday), '23505');
    await expectSqlState(
      db.manager.insert(BusinessWorkingHour, { ...monday, weekday: 2, closes_at: '08:00' }),
      '23514',
    );
  });
});

describe('BusinessService', () => {
  const service = () =>
    new BusinessService(
      db,
      new BusinessAccessService(db),
      new NotificationService(db),
      new MediaService(db, new DisabledImageStorage()),
    );
  const input = async (type: 'SALON' | 'MASTER') =>
    CreateBusinessSchema.parse({
      type,
      name: 'Nails by Anna',
      slug: uniqueSlug('nails'),
      category_id: (await make.category()).id,
    });

  it('creates drafts with an owner employee; one user may own several', async () => {
    const owner = await make.user({ first_name: 'Anna', last_name: 'Koval' });
    const salon = await service().create(owner.id, await input('SALON'));
    const master = await service().create(owner.id, await input('MASTER'));
    expect(await db.manager.countBy(Business, { owner_id: owner.id })).toBe(2);

    // The stored row, serialized as JSON, satisfies the contract.
    const wire = BusinessSchema.parse(JSON.parse(JSON.stringify(salon)));
    expect(wire).toMatchObject({
      status: 'DRAFT',
      currency: 'UAH',
      rating_avg: 0,
      reviews_count: 0,
    });

    const employee = (business_id: string) => db.manager.findOneBy(Employee, { business_id });
    expect(await employee(master.id)).toMatchObject({
      role: 'OWNER',
      user_id: owner.id,
      first_name: 'Anna',
      last_name: 'Koval',
      bookable: true,
    });
    expect(await employee(salon.id)).toMatchObject({ role: 'OWNER', bookable: false });
  });

  it('submits only a complete business and logs admin decisions', async () => {
    const [business, admin, city] = await Promise.all([make.business(), make.user(), make.city()]);
    await make.employee(business.id, { user_id: business.owner_id, role: 'OWNER' });
    const status = async () =>
      (await db.manager.findOneByOrFail(Business, { id: business.id })).status;
    const refusal = await service()
      .submitForReview(business.owner_id, business.id)
      .catch((error: unknown) => error);
    expect(refusal).toMatchObject({
      status: 422,
      response: { missing: ['location', 'working_hours', 'active_procedure'] },
    });

    await locate(business.id, city.id);
    await db.manager.insert(BusinessWorkingHour, {
      business_id: business.id,
      weekday: 7,
      is_closed: true,
    });
    await make.procedure(business.id);
    await service().submitForReview(business.owner_id, business.id);
    expect(await status()).toBe('PENDING_REVIEW');

    const event = await service().moderate(business.id, admin.id, { action: 'APPROVE' });
    expect(await status()).toBe('PUBLISHED');
    expect(await db.manager.findOneBy(ModerationEvent, { id: event.id })).toMatchObject({
      action: 'APPROVE',
      admin_id: admin.id,
      business_id: business.id,
    });
    await expect(
      service().moderate(business.id, admin.id, { action: 'APPROVE' }),
    ).rejects.toMatchObject({ status: 409 });

    const change = { reason: 'edited' };
    await expect(db.manager.update(ModerationEvent, event.id, change)).rejects.toThrow(
      'cannot be changed',
    );
    await expect(db.manager.delete(ModerationEvent, event.id)).rejects.toThrow('cannot be changed');
    await expect(db.manager.save(Object.assign(event, change))).rejects.toThrow(
      'cannot be changed',
    );
  });

  it('finds published businesses within a radius, nearest first', async () => {
    const [city, elsewhere] = await Promise.all([make.city(), make.city()]);
    const place = async (
      km: number,
      status: Business['status'] = 'PUBLISHED',
      city_id = city.id,
    ) => {
      const business = await make.business({ status });
      // One degree of latitude is about 111 km.
      await locate(business.id, city_id, { ...KYIV, lat: KYIV.lat + km / 111.2 });
      return business;
    };
    const far = await place(5);
    const middle = await place(2.5);
    const near = await place(0.5);
    await place(0.1, 'HIDDEN');
    await place(1, 'PUBLISHED', elsewhere.id);

    const search = async (query: object) => {
      const result = await new PublicBusinessService(
        db,
        new ProcedureService(
          db,
          new BusinessAccessService(db),
          new MediaService(db, new DisabledImageStorage()),
        ),
      ).search(BusinessQuerySchema.parse({ city: city.slug, ...query }));
      return { ids: result.items.map((item) => item.id), total: result.total };
    };
    const around = { ...KYIV, radius_m: 3000 };
    expect(await search({ near: around })).toEqual({ ids: [near.id, middle.id], total: 2 });
    expect(await search({ near: around, page: 2, page_size: 1 })).toEqual({
      ids: [middle.id],
      total: 2,
    });
    expect((await search({})).ids.sort()).toEqual([far.id, middle.id, near.id].sort());

    const category = await db.manager.findOneByOrFail(Business, { id: far.id });
    const { slug } = (
      await db.manager.findOneOrFail(Business, {
        where: { id: category.id },
        relations: { category: true },
      })
    ).category!;
    expect((await search({ category: slug })).ids).toEqual([far.id]);
    expect((await search({ district: 'none' })).ids).toEqual([]);
  });
});

describe('MediaService', () => {
  const item = { variants: [], sort: 0 };

  it('replaces singleton kinds and accumulates the gallery', async () => {
    const service = new MediaService(db, new DisabledImageStorage());
    const owner = { owner_type: 'BUSINESS' as const, owner_id: (await make.business()).id };
    const attach = (kind: 'LOGO' | 'GALLERY', storage_key: string, sort = 0) =>
      service.attach({ ...item, ...owner, kind, storage_key, sort });
    await attach('LOGO', 'old');
    await attach('LOGO', 'new');
    await attach('GALLERY', 'g1', 1);
    await attach('GALLERY', 'g0', 0);
    const keys = async (kind: 'LOGO' | 'GALLERY') =>
      (await db.manager.find(Media, { where: { ...owner, kind }, order: { sort: 'ASC' } })).map(
        (media) => media.storage_key,
      );
    expect(await keys('LOGO')).toEqual(['new']);
    expect(await keys('GALLERY')).toEqual(['g0', 'g1']);
    // The database refuses a second logo even without the service.
    await expectSqlState(
      db.manager.insert(Media, { ...item, ...owner, kind: 'LOGO', storage_key: 'x' }),
      '23505',
    );
  });

  it('sets the avatar of a user and refuses an unknown owner', async () => {
    const service = new MediaService(db, new DisabledImageStorage());
    const user = await make.user();
    const avatar = {
      ...item,
      owner_type: 'USER' as const,
      kind: 'AVATAR' as const,
      storage_key: 'a',
    };
    await service.attach({ ...avatar, owner_id: user.id });
    const second = await service.attach({ ...avatar, owner_id: user.id });
    expect((await db.manager.findOneByOrFail(User, { id: user.id })).avatar).toBe(second.id);
    await expect(service.attach({ ...avatar, owner_id: second.id })).rejects.toMatchObject({
      status: 404,
    });
  });
});
