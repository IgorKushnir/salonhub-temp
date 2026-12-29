import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Appointment, Business, Client, Employee, Procedure, Review } from '../database/entities';
import { at, onlineSalons } from '../test/booking';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const salon = onlineSalons(() => api);
const { person } = people(() => api);
const make = factories(() => api.db);

/** Moves a booked visit so that it ended some hours ago. */
const ended = async (id: string, hours: number) => {
  const end = Date.now() - hours * 3_600_000;
  await api.db.manager.update(Appointment, id, {
    starts_at: new Date(end - 3_600_000),
    ends_at: new Date(end),
    buffer_end_at: new Date(end),
  });
};

/** A salon and a signed-in client with one booked visit. */
async function booked(time = '10:00') {
  const parts = await salon();
  const client = await person();
  const response = await parts.book(client, at(1, time));
  expect(response.status).toBe(201);
  return { ...parts, client_user: client, id: response.body.id as string };
}

describe('visits of a client', () => {
  it('need a session', async () => {
    expect((await api.send('get', '/me/visits')).status).toBe(401);
  });

  it('lists what the account booked, upcoming apart from past', async () => {
    const { client_user, business, id, visit, employee } = await booked();
    // Entered by staff for the same client record, and with a comment.
    const [record] = await api.db.manager.findBy(Client, {
      business_id: business.id,
      user_id: client_user.id,
    });
    await visit(at(2, '12:00'), { client_id: record!.id, comment: 'Secret' });

    const upcoming = await client_user.get('/me/visits');
    expect(upcoming.body).toMatchObject({
      total: 1,
      items: [
        {
          id,
          status: 'SCHEDULED',
          business: { slug: business.slug, location: { address: 'Khreshchatyk 1' } },
          procedure: { name: 'Manicure' },
          employee: { first_name: employee.first_name },
          review: null,
          can_review: false,
        },
      ],
    });
    expect(Object.keys(upcoming.body.items[0]).sort()).toEqual([
      'business',
      'can_review',
      'currency',
      'duration_min',
      'employee',
      'ends_at',
      'id',
      'price',
      'procedure',
      'review',
      'starts_at',
      'status',
    ]);
    expect(Object.keys(upcoming.body.items[0].employee).sort()).toEqual([
      'first_name',
      'last_name',
    ]);

    await ended(id, 2);
    expect((await client_user.get('/me/visits')).body.total).toBe(0);
    expect((await client_user.get('/me/visits?period=past')).body).toMatchObject({
      total: 1,
      items: [{ id, can_review: false }],
    });
    expect((await (await person()).get('/me/visits?period=past')).body.total).toBe(0);
  });

  it('offers no review to staff of the business, or once the business is deleted', async () => {
    const { client_user, business, id } = await booked();
    await ended(id, 25);
    const first = async () =>
      (await client_user.get('/me/visits?period=past')).body.items[0] as object;
    expect(await first()).toMatchObject({ can_review: true });

    const job = await make.employee(business.id, { user_id: client_user.id });
    expect(await first()).toMatchObject({ can_review: false });

    await api.db.manager.update(Employee, job.id, { is_active: false, deleted_at: new Date() });
    await api.db.manager.update(Business, business.id, {
      deleted_at: new Date(),
      status: 'HIDDEN',
    });
    expect(await first()).toMatchObject({ can_review: false, business: { slug: null } });
  });

  it('leaves out a guest booking of the same client', async () => {
    const { client_user, business, visit, id } = await booked();
    const record = await api.db.manager.findOneByOrFail(Client, {
      business_id: business.id,
      user_id: client_user.id,
    });
    await visit(at(3, '12:00'), { client_id: record.id, source: 'ONLINE', created_by: null });
    const { body } = await client_user.get('/me/visits');
    expect(body.items).toMatchObject([{ id }]);
    expect(body.total).toBe(1);
  });

  it('shows the business without a link once it is hidden', async () => {
    const { client_user, business } = await booked();
    await api.db.manager.update(Business, business.id, { status: 'HIDDEN' });
    const { body } = await client_user.get('/me/visits');
    expect(body.items[0].business).toMatchObject({ name: business.name, slug: null });
  });
});

describe('review and reply', () => {
  it('goes from the visit to the public page', async () => {
    const { client_user, user: owner, manage, business, colleague, id, procedure } = await booked();
    const send = () =>
      client_user.post('/reviews', { appointment_id: id, rating: 4, text: 'Nice' });

    expect(answer(await send())).toEqual([409, 'APPOINTMENT_NOT_REVIEWABLE']);
    await ended(id, 25);
    expect((await client_user.get('/me/visits?period=past')).body.items[0].can_review).toBe(true);
    expect((await send()).status).toBe(201);
    expect(answer(await send())).toEqual([409, 'UNIQUE_CONFLICT']);
    // A later result does not take the review away.
    await api.db.manager.update(Appointment, id, { status: 'NO_SHOW' });

    const reviews = `${manage}/reviews`;
    expect((await colleague.get(reviews)).status).toBe(403);
    expect((await client_user.get(reviews)).status).toBe(404);
    const waiting = await owner.get(`${reviews}?unanswered=true&page_size=1`);
    expect(waiting.body).toMatchObject({
      total: 1,
      unanswered: 1,
      items: [{ rating: 4, text: 'Nice', procedure: { name: 'Manicure' } }],
    });
    const review_id = waiting.body.items[0].id as string;

    const reply = `${reviews}/${review_id}/reply`;
    expect((await owner.put(reply, { reply_text: ' ' })).status).toBe(400);
    expect((await colleague.put(reply, { reply_text: 'Hi' })).status).toBe(403);
    expect((await owner.put(reply, { reply_text: 'Thank you' })).status).toBe(204);
    // A deleted procedure keeps its name.
    await api.db.manager.update(Procedure, procedure.id, {
      status: 'INACTIVE',
      deleted_at: new Date(),
    });
    const open = `/businesses/by-slug/${business.slug}/reviews`;
    const published = await api.send('get', open);
    expect(published.body.items).toMatchObject([
      { rating: 4, reply_text: 'Thank you', procedure: { name: 'Manicure' } },
    ]);
    const visits = await client_user.get('/me/visits?period=past');
    expect(visits.body.items[0]).toMatchObject({
      can_review: false,
      review: { rating: 4, text: 'Nice', reply_text: 'Thank you', status: 'PUBLISHED' },
    });

    expect((await owner.delete(reply)).status).toBe(204);
    expect((await api.send('get', open)).body.items[0].reply_text).toBeNull();
  });
});

describe('reviews of the author', () => {
  it('need a session', async () => {
    expect((await api.send('get', '/me/reviews')).status).toBe(401);
  });

  it('are only the own ones, hidden ones too, without the reason', async () => {
    const { client_user, business, id } = await booked();
    await ended(id, 30);
    const written = await client_user.post('/reviews', {
      appointment_id: id,
      rating: 4,
      text: 'Good',
    });
    expect(written.status).toBe(201);
    const list = async () => (await client_user.get('/me/reviews')).body;
    expect(await list()).toMatchObject({
      total: 1,
      items: [{ rating: 4, text: 'Good', status: 'PUBLISHED', business: { slug: business.slug } }],
    });
    expect((await (await person()).get('/me/reviews')).body.total).toBe(0);

    await api.db.manager.update(Review, written.body.id, {
      status: 'HIDDEN',
      moderation_reason: 'Spam',
    });
    await api.db.manager.update(Business, business.id, { status: 'HIDDEN' });
    const [hidden] = (await list()).items;
    expect(hidden).toMatchObject({ status: 'HIDDEN', business: { slug: null } });
    expect(hidden).not.toHaveProperty('moderation_reason');
  });
});
