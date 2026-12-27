import { ReviewSchema } from '@salonhub/shared';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BusinessAccessService } from '../business/business-access.service';
import { Appointment, Business, Employee, Favorite, Review } from '../database/entities';
import { FavoriteService } from '../favorite/favorite.service';
import { connect, expectSqlState } from '../test/database';
import { factories } from '../test/factories';
import { ReviewService } from './review.service';

let db: DataSource;
const make = factories(() => db);
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db?.destroy());

describe('ReviewService', () => {
  const service = () => new ReviewService(db, new BusinessAccessService(db));
  /** A completed visit that the client of the salon booked online. */
  const booked = (
    salon: Awaited<ReturnType<typeof make.salon>>,
    starts_at: string,
    values: Parameters<typeof make.appointment>[2] = {},
  ) =>
    make.appointment(salon, starts_at, {
      source: 'ONLINE',
      created_by: salon.user.id,
      status: 'COMPLETED',
      ...values,
    });
  const rating = async (id: string) => {
    const { rating_avg, reviews_count } = await db.manager.findOneByOrFail(Business, { id });
    return [rating_avg, reviews_count];
  };

  it('keeps the business rating in step with published reviews', async () => {
    const salon = await make.salon();
    const visits = await Promise.all(
      ['08', '10'].map((hour) => booked(salon, `2026-03-02T${hour}:00:00Z`)),
    );
    const [first, second] = visits.map((visit) => visit.id) as [string, string];
    const review = (appointment_id: string, stars: number) =>
      service().create(salon.user.id, { appointment_id, rating: stars });

    await review(first, 3);
    expect(await rating(salon.business.id)).toEqual([3, 1]);
    const five = await review(second, 5);
    expect(await rating(salon.business.id)).toEqual([4, 2]);
    const stored = await db.manager.findOneByOrFail(Review, { id: five.id });
    expect(ReviewSchema.parse(JSON.parse(JSON.stringify(stored)))).toMatchObject({
      business_id: salon.business.id,
      employee_id: salon.employee.id,
      user_id: salon.user.id,
      status: 'PUBLISHED',
    });

    await service().moderate(five.id, { status: 'HIDDEN', reason: 'Spam' });
    expect(await rating(salon.business.id)).toEqual([3, 1]);
    await service().moderate(five.id, { status: 'PUBLISHED' });
    expect(await rating(salon.business.id)).toEqual([4, 2]);

    // A refused second review changes nothing.
    await expectSqlState(review(second, 1), '23505');
    expect(await rating(salon.business.id)).toEqual([4, 2]);
  });

  it('counts reviews written at the same time', async () => {
    const salon = await make.salon();
    const visits = await Promise.all(
      ['08', '10', '12', '14'].map((hour) => booked(salon, `2026-03-02T${hour}:00:00Z`)),
    );
    await Promise.all(
      visits.map((visit) =>
        service().create(salon.user.id, { appointment_id: visit.id, rating: 4 }),
      ),
    );
    expect(await rating(salon.business.id)).toEqual([4, 4]);
  });

  it('accepts only the account that booked a visit that took place', async () => {
    const salon = await make.salon();
    const cancelled = await booked(salon, '2026-03-02T10:00:00Z', { status: 'CANCELLED' });
    const unmarked = await booked(salon, '2026-03-02T12:00:00Z', { status: 'SCHEDULED' });
    const entered = await make.appointment(salon, '2026-03-02T14:00:00Z', { status: 'COMPLETED' });
    const stranger = await make.user();
    const review = (user_id: string, appointment_id: string) =>
      service().create(user_id, { appointment_id, rating: 5 });

    await expect(review(salon.user.id, cancelled.id)).rejects.toMatchObject({ status: 409 });
    await expect(review(stranger.id, unmarked.id)).rejects.toMatchObject({ status: 403 });
    // Linked to the client record of the user, but entered by staff.
    await expect(review(salon.user.id, entered.id)).rejects.toMatchObject({ status: 403 });
    await expect(review(salon.user.id, unmarked.id)).resolves.toMatchObject({ rating: 5 });
  });

  it('refuses people who work in the business, and deleted businesses', async () => {
    const salon = await make.salon();
    const visit = await booked(salon, '2026-03-02T10:00:00Z');
    const review = () => service().create(salon.user.id, { appointment_id: visit.id, rating: 5 });

    const job = await make.employee(salon.business.id, { user_id: salon.user.id });
    await expect(review()).rejects.toMatchObject({ status: 403 });
    await db.manager.update(Employee, job.id, { is_active: false, deleted_at: new Date() });
    await db.manager.update(Business, salon.business.id, {
      deleted_at: new Date(),
      status: 'HIDDEN',
    });
    await expect(review()).rejects.toMatchObject({ status: 409 });
  });

  it('refuses a visit that is marked a no-show while it is being reviewed', async () => {
    const salon = await make.salon();
    const visit = await booked(salon, '2026-03-02T10:00:00Z', { status: 'SCHEDULED' });
    // Staff change the status as the API does, with a lock of the business, and have not finished.
    const staff = db.createQueryRunner();
    await staff.startTransaction();
    await staff.manager.findOne(Business, {
      where: { id: salon.business.id },
      lock: { mode: 'for_key_share' },
    });
    await staff.manager.update(Appointment, visit.id, { status: 'NO_SHOW' });

    const refused = expect(
      service().create(salon.user.id, { appointment_id: visit.id, rating: 1 }),
    ).rejects.toMatchObject({ response: { code: 'APPOINTMENT_NOT_REVIEWABLE' } });
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await staff.commitTransaction();
    await staff.release();
    await refused;
    expect(await rating(salon.business.id)).toEqual([0, 0]);
  });

  it('lists the newest first and filters those without a reply', async () => {
    const salon = await make.salon();
    const manager = await make.user();
    await make.employee(salon.business.id, { user_id: manager.id, role: 'MANAGER' });
    const ids: string[] = [];
    for (const [day, stars] of [1, 2, 3].entries()) {
      const visit = await booked(salon, `2026-03-0${day + 2}T10:00:00Z`);
      const input = { appointment_id: visit.id, rating: stars };
      ids.push((await service().create(salon.user.id, input)).id);
    }
    await service().reply(manager.id, salon.business.id, ids[1]!, { reply_text: 'Hi' });
    const list = (unanswered: boolean) =>
      service().listForBusiness(manager.id, salon.business.id, {
        unanswered,
        page: 1,
        page_size: 20,
      });
    const stars = async (unanswered: boolean) =>
      (await list(unanswered)).items.map((review) => review.rating);

    expect(await stars(false)).toEqual([3, 2, 1]);
    expect(await stars(true)).toEqual([3, 1]);
    expect((await list(false)).unanswered).toBe(2);
  });

  it('lets managers reply, edit and delete the reply', async () => {
    const salon = await make.salon();
    const [manager, employee] = await Promise.all([make.user(), make.user()]);
    await make.employee(salon.business.id, { user_id: manager.id, role: 'MANAGER' });
    await make.employee(salon.business.id, { user_id: employee.id, role: 'EMPLOYEE' });
    const visit = await booked(salon, '2026-03-02T10:00:00Z');
    const { id } = await service().create(salon.user.id, { appointment_id: visit.id, rating: 5 });
    const business = salon.business.id;
    const read = () => db.manager.findOneByOrFail(Review, { id });
    const reply = (user_id: string, reply_text: string, now?: Date) =>
      service().reply(user_id, business, id, { reply_text }, now);
    const remove = (now?: Date) => service().deleteReply(manager.id, business, id, now);
    const list = (unanswered = false) =>
      service().listForBusiness(manager.id, business, { unanswered, page: 1, page_size: 20 });
    const days = (count: number) => new Date(Date.UTC(2026, 3, 1 + count));

    await expect(reply(employee.id, 'Hi')).rejects.toMatchObject({ status: 403 });
    expect(await list(true)).toMatchObject({ total: 1, unanswered: 1 });
    await reply(manager.id, 'Thanks', days(0));
    await reply(manager.id, 'Thank you!', days(2));
    expect(await read()).toMatchObject({ reply_text: 'Thank you!', replied_at: days(0) });
    expect(await list(true)).toMatchObject({ total: 0, unanswered: 0 });

    await remove(days(3));
    expect(await list()).toMatchObject({
      unanswered: 1,
      items: [{ reply_text: null, replied_at: null, can_delete_reply: false }],
    });
    const open = { page: 1, page_size: 10 };
    expect((await service().listPublic(business, open)).items).toMatchObject([
      { reply_text: null, replied_at: null, procedure: { name: 'Manicure' } },
    ]);

    // Posted again: shown again, and the 30 days still count from the first time.
    await reply(manager.id, 'Again', days(4));
    expect(await read()).toMatchObject({ reply_deleted_at: null, replied_at: days(0) });
    await expect(remove(days(31))).rejects.toMatchObject({
      response: { code: 'REPLY_NOT_DELETABLE' },
    });
    expect(await list()).toMatchObject({ items: [{ reply_text: 'Again' }] });
  });

  it('keeps replies inside the business and off hidden reviews', async () => {
    const [salon, other] = await Promise.all([make.salon(), make.salon()]);
    const manager = await make.user();
    await make.employee(other.business.id, { user_id: manager.id, role: 'MANAGER' });
    const visit = await booked(salon, '2026-03-02T10:00:00Z');
    const { id } = await service().create(salon.user.id, { appointment_id: visit.id, rating: 1 });
    const text = { reply_text: 'Hi' };

    for (const business_id of [other.business.id, salon.business.id]) {
      await expect(service().reply(manager.id, business_id, id, text)).rejects.toMatchObject({
        status: 404,
      });
      await expect(service().deleteReply(manager.id, business_id, id)).rejects.toMatchObject({
        status: 404,
      });
    }

    await make.employee(salon.business.id, { user_id: manager.id, role: 'MANAGER' });
    await service().moderate(id, { status: 'HIDDEN', reason: 'Spam' });
    await expect(service().reply(manager.id, salon.business.id, id, text)).rejects.toMatchObject({
      response: { code: 'REVIEW_HIDDEN' },
    });
    const all = { unanswered: false, page: 1, page_size: 20 };
    const listed = await service().listForBusiness(manager.id, salon.business.id, all);
    expect(listed).toMatchObject({ total: 1, unanswered: 0, items: [{ status: 'HIDDEN' }] });
    expect(listed.items[0]).not.toHaveProperty('moderation_reason');
  });
});

describe('FavoriteService', () => {
  const service = () => new FavoriteService(db);
  const page = { page: 1, page_size: 20 };

  it('saves a published business once and removes it', async () => {
    const [user, business] = await Promise.all([
      make.user(),
      make.business({ status: 'PUBLISHED' }),
    ]);
    const pair = { user_id: user.id, business_id: business.id };
    await service().add(user.id, business.id);
    const saved = await db.manager.findOneBy(Favorite, pair);
    await service().add(user.id, business.id);
    expect(await db.manager.findBy(Favorite, { user_id: user.id })).toEqual([saved]);
    await expectSqlState(db.manager.insert(Favorite, pair), '23505');

    await service().remove(user.id, business.id);
    await service().remove(user.id, business.id);
    expect((await service().list(user.id, page)).total).toBe(0);
  });

  it('refuses a draft', async () => {
    const [user, business] = await Promise.all([make.user(), make.business()]);
    await expect(service().add(user.id, business.id)).rejects.toMatchObject({
      status: 409,
      response: { code: 'BUSINESS_NOT_PUBLISHED' },
    });
  });

  it('lists newest first and hides unpublished businesses', async () => {
    const user = await make.user();
    const older = await make.business({ status: 'PUBLISHED' });
    const newer = await make.business({ status: 'PUBLISHED' });
    await service().add(user.id, older.id);
    await service().add(user.id, newer.id);
    const ids = async () => (await service().list(user.id, page)).items.map((f) => f.business_id);
    expect(await ids()).toEqual([newer.id, older.id]);
    await db.manager.update(Business, newer.id, { status: 'HIDDEN' });
    expect(await ids()).toEqual([older.id]);
    await db.manager.update(Business, newer.id, { status: 'PUBLISHED' });
    expect(await ids()).toEqual([newer.id, older.id]);
  });
});
