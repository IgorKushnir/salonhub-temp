import { ReviewSchema } from '@salonhub/shared';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Business, Favorite, Review } from '../database/entities';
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
  const service = () => new ReviewService(db);
  const rating = async (id: string) => {
    const { rating_avg, reviews_count } = await db.manager.findOneByOrFail(Business, { id });
    return [rating_avg, reviews_count];
  };

  it('keeps the business rating in step with published reviews', async () => {
    const salon = await make.salon();
    const visits = await Promise.all(
      ['08', '10'].map((hour) =>
        make.appointment(salon, `2026-03-02T${hour}:00:00Z`, { status: 'COMPLETED' }),
      ),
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
      ['08', '10', '12', '14'].map((hour) =>
        make.appointment(salon, `2026-03-02T${hour}:00:00Z`, { status: 'COMPLETED' }),
      ),
    );
    await Promise.all(
      visits.map((visit) =>
        service().create(salon.user.id, { appointment_id: visit.id, rating: 4 }),
      ),
    );
    expect(await rating(salon.business.id)).toEqual([4, 4]);
  });

  it('accepts only the client of a completed visit', async () => {
    const salon = await make.salon();
    const scheduled = await make.appointment(salon, '2026-03-02T10:00:00Z');
    const completed = await make.appointment(salon, '2026-03-02T12:00:00Z', {
      status: 'COMPLETED',
    });
    const stranger = await make.user();
    await expect(
      service().create(salon.user.id, { appointment_id: scheduled.id, rating: 5 }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      service().create(stranger.id, { appointment_id: completed.id, rating: 5 }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('lets managers reply and edit the reply', async () => {
    const salon = await make.salon();
    const visit = await make.appointment(salon, '2026-03-02T10:00:00Z', { status: 'COMPLETED' });
    const { id } = await service().create(salon.user.id, { appointment_id: visit.id, rating: 5 });
    const read = () => db.manager.findOneByOrFail(Review, { id });
    const reply = (role: 'MANAGER' | 'EMPLOYEE', reply_text: string) =>
      service().reply(id, { role, employee_id: salon.employee.id }, { reply_text });

    await expect(reply('EMPLOYEE', 'Hi')).rejects.toMatchObject({ status: 403 });
    await reply('MANAGER', 'Thanks');
    const { replied_at } = await read();
    expect(replied_at).toBeInstanceOf(Date);
    await reply('MANAGER', 'Thank you!');
    expect(await read()).toMatchObject({ reply_text: 'Thank you!', replied_at });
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
