import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Appointment,
  Business,
  Client,
  Notification,
  OtpCode,
  ReminderSettings,
  User,
} from '../database/entities';
import { OtpService } from '../otp/otp.service';
import { SmsSender } from '../sms/sms-sender';
import { at, onlineSalons } from '../test/booking';
import { uniquePhone } from '../test/database';
import { type Api, randomIp, startApi } from '../test/http';
import { answer, people } from '../test/people';

let api: Api;
const sent: { phone: string; text: string }[] = [];
beforeAll(async () => {
  api = await startApi({ SMS_SENDER: 'log' });
  vi.spyOn(api.app.get(SmsSender), 'send').mockImplementation((phone, text) => {
    sent.push({ phone, text });
    return Promise.resolve();
  });
});
beforeEach(() => void (sent.length = 0));
afterAll(() => api?.close());

const salon = onlineSalons(() => api);
const { person } = people(() => api);
const OK = [201, undefined];
const WRONG = [422, 'CODE_WRONG'];
const EXPIRED = [422, 'CODE_EXPIRED'];

const ask = (phone: string, locale = 'en', ip?: string) =>
  api.send('post', '/bookings/guest/code', { body: { phone, locale }, ip });
const codeOf = (phone: string) =>
  /\d{6}/.exec(sent.filter((message) => message.phone === phone).at(-1)!.text)![0];
/** A new code for the phone, as if the earlier ones were sent long ago. */
async function newCode(phone: string) {
  await age(phone, 2 * 3600);
  expect((await ask(phone)).status).toBe(204);
  return codeOf(phone);
}
const age = (phone: string, seconds: number) =>
  api.db.query(
    `UPDATE otp_codes SET created_at = created_at - make_interval(secs => $2),
       expires_at = expires_at - make_interval(secs => $2) WHERE destination = $1`,
    [phone, seconds],
  );
const other = (code: string) => (code === '000000' ? '000001' : '000000');

async function setup() {
  const parts = await salon();
  const phone = uniquePhone();
  const code = await newCode(phone);
  const guest = { first_name: 'Iryna', phone, code };
  return {
    ...parts,
    phone,
    code,
    book: (starts_at: string, values: object = {}) =>
      api.send('post', '/bookings/guest', {
        body: parts.input(starts_at, { ...guest, ...values }),
      }),
    visits: () => api.db.manager.findBy(Appointment, { business_id: parts.business.id }),
    clients: () => api.db.manager.findBy(Client, { business_id: parts.business.id, phone }),
  };
}

describe('requesting a code', () => {
  it('sends it in the language of the page and answers without it', async () => {
    const [en, ua] = [uniquePhone(), uniquePhone()];
    const response = await ask(en);
    expect([response.status, response.text]).toEqual([204, '']);
    await ask(ua, 'ua');
    expect(sent.map(({ text }) => text.slice(6))).toEqual([
      expect.stringContaining('is your SalonHub code'),
      expect.stringContaining('ваш код SalonHub'),
    ]);
  });

  it('answers the same for a known and an unknown phone', async () => {
    const { business } = await salon();
    const phone = uniquePhone();
    await person({ phone });
    await api.db.manager.insert(Client, { business_id: business.id, first_name: 'Ira', phone });
    const [known, unknown] = [await ask(phone), await ask(uniquePhone())];
    expect([known.status, known.text]).toEqual([unknown.status, unknown.text]);
  });

  it.each(['+48501234567', '+38050123456', '+3805012345678', 'x'])('refuses %s', async (phone) => {
    const response = await ask(phone);
    expect(answer(response)).toEqual([400, 'VALIDATION_FAILED']);
    expect(response.body.issues[0].path).toEqual(['phone']);
    expect(sent).toEqual([]);
  });

  it('waits 60 seconds', async () => {
    const phone = uniquePhone();
    await ask(phone);
    await age(phone, 20);
    const refused = await ask(phone);
    expect(answer(refused)).toEqual([429, 'CODE_ALREADY_SENT']);
    expect(refused.body.retry_after_seconds).toBeGreaterThan(30);
    expect(refused.body.retry_after_seconds).toBeLessThanOrEqual(40);
    expect(sent).toHaveLength(1);
    await age(phone, 41);
    expect((await ask(phone)).status).toBe(204);
  });

  it('allows 5 an hour', async () => {
    const phone = uniquePhone();
    for (let i = 0; i < 5; i++) {
      expect((await ask(phone)).status).toBe(204);
      await age(phone, 120);
    }
    const refused = await ask(phone);
    expect(answer(refused)).toEqual([429, 'CODE_ALREADY_SENT']);
    // The first of the five was sent 10 minutes ago.
    expect(refused.body.retry_after_seconds).toBeGreaterThan(49 * 60);
    expect(refused.body.retry_after_seconds).toBeLessThanOrEqual(50 * 60);
    expect(sent).toHaveLength(5);
  });

  it('sends one of two requested at once', async () => {
    for (let round = 0; round < 10; round++) {
      const phone = uniquePhone();
      const results = await Promise.all([ask(phone), ask(phone)]);
      expect(results.map(({ status }) => status).sort()).toEqual([204, 429]);
      expect(sent.filter((message) => message.phone === phone)).toHaveLength(1);
    }
  });

  it('accepts 10 requests a minute from one address', async () => {
    const ip = randomIp();
    for (let i = 0; i < 10; i++) expect((await ask(uniquePhone(), 'en', ip)).status).toBe(204);
    expect(answer(await ask(uniquePhone(), 'en', ip))).toEqual([429, 'TOO_MANY_REQUESTS']);
  });

  it('can be repeated at once when the message was not sent', async () => {
    const phone = uniquePhone();
    vi.mocked(api.app.get(SmsSender).send).mockRejectedValueOnce(new Error('down'));
    expect(answer(await ask(phone))).toEqual([503, 'CODE_NOT_SENT']);
    expect((await ask(phone)).status).toBe(204);
  });

  it('removes codes that expired more than a day ago', async () => {
    const [old, recent] = [uniquePhone(), uniquePhone()];
    await ask(old);
    await ask(recent);
    await age(old, 2 * 86_400);
    await age(recent, 7200);
    await ask(uniquePhone());
    const { manager } = api.db;
    expect(await manager.countBy(OtpCode, { destination: old })).toBe(0);
    expect(await manager.countBy(OtpCode, { destination: recent })).toBe(1);
  });
});

describe('booking as a guest', () => {
  it('books with the right code, without an account or a session', async () => {
    const { book, visits, clients, phone, manage, user } = await setup();
    const { manager } = api.db;
    const count = async () => [
      await manager.countBy(User, { phone }),
      await manager.countBy(User, { first_name: 'Iryna' }),
    ];
    const before = await count();
    const response = await book(at(1, '10:00'), { last_name: 'Bila' });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ status: 'SCHEDULED', source: 'ONLINE', price: 80000 });
    expect(await count()).toEqual(before);
    expect(await visits()).toMatchObject([{ created_by: null }]);
    expect(await clients()).toMatchObject([
      { first_name: 'Iryna', last_name: 'Bila', user_id: null },
    ]);

    // For the staff it is a visit like any other.
    const url = `${manage}/appointments/${response.body.id}`;
    expect((await user.get(url)).body).toMatchObject({ creator: null, client: { phone } });
    expect((await user.get(`${manage}/appointments`)).body.total).toBe(1);
    expect((await user.patch(url, { starts_at: at(1, '12:00') })).body.creator).toBeNull();
    expect((await user.patch(`${url}/status`, { status: 'CANCELLED' })).status).toBe(200);
  });

  it('counts wrong codes, and blocks the right one after 5', async () => {
    const { book, visits, code } = await setup();
    for (let i = 0; i < 5; i++) {
      expect(answer(await book(at(1, '10:00'), { code: other(code) }))).toEqual(WRONG);
    }
    expect(answer(await book(at(1, '10:00')))).toEqual(EXPIRED);
    expect(await visits()).toEqual([]);
  });

  it('counts at most 5 of ten wrong codes sent at once', async () => {
    const { book, visits, code, phone } = await setup();
    const results = await Promise.all(
      Array.from({ length: 10 }, () => book(at(1, '10:00'), { code: other(code) })),
    );
    expect(results.map(answer).filter(([, reason]) => reason === 'CODE_WRONG')).toHaveLength(5);
    expect(results.map(answer).filter(([, reason]) => reason === 'CODE_EXPIRED')).toHaveLength(5);
    const stored = await api.db.manager.findOneByOrFail(OtpCode, { destination: phone });
    expect(stored.attempts).toBe(5);
    expect(await visits()).toEqual([]);
  });

  it('accepts only the latest code of this phone and purpose, for 10 minutes', async () => {
    const { book, code, phone } = await setup();
    const phone2 = uniquePhone();
    const foreign = await newCode(phone2);
    if (foreign !== code) {
      expect(answer(await book(at(1, '10:00'), { code: foreign }))).toEqual(WRONG);
    }
    expect(answer(await book(at(1, '10:00'), { phone: uniquePhone() }))).toEqual(EXPIRED);
    const { manager } = api.db;
    await manager.update(OtpCode, { destination: phone }, { purpose: 'LOGIN' });
    expect(answer(await book(at(1, '10:00')))).toEqual(EXPIRED);
    await manager.update(OtpCode, { destination: phone }, { purpose: 'BOOKING' });
    // And the other way round: a code for a booking does not change a contact.
    await expect(
      api.app.get(OtpService).verify(phone, 'VERIFY_CONTACT', code),
    ).rejects.toMatchObject({ status: 422 });

    const second = await newCode(phone);
    if (second !== code) expect(answer(await book(at(1, '10:00')))).toEqual(WRONG);
    await age(phone, 601);
    expect(answer(await book(at(1, '10:00'), { code: second }))).toEqual(EXPIRED);
  });

  it('names a wrong field without counting a try', async () => {
    const { book, phone } = await setup();
    for (const [values, field] of [
      [{ first_name: ' ' }, 'first_name'],
      [{ phone: '+48501234567' }, 'phone'],
      [{ code: '12' }, 'code'],
    ] as const) {
      const response = await book(at(1, '10:00'), values);
      expect(response.status).toBe(400);
      expect(response.body.issues[0].path).toEqual([field]);
    }
    const stored = await api.db.manager.findOneByOrFail(OtpCode, { destination: phone });
    expect(stored.attempts).toBe(0);
  });

  it('keeps the code, and creates no client, when the booking is refused', async () => {
    const { book, visit, clients } = await setup();
    await visit(at(1, '10:00'));
    expect(answer(await book(at(1, '10:00')))).toEqual([409, 'TIME_NOT_AVAILABLE']);
    expect(await clients()).toEqual([]);
    expect(answer(await book(at(1, '11:10')))).toEqual(OK);
    // Used up now.
    expect(answer(await book(at(1, '14:00')))).toEqual(EXPIRED);
  });

  it('creates one visit from one code used twice at once', async () => {
    for (let round = 0; round < 20; round++) {
      const { book, visits } = await setup();
      const results = await Promise.all([book(at(1, '10:00')), book(at(2, '10:00'))]);
      expect(results.map(answer).sort()).toEqual([OK, EXPIRED]);
      expect(await visits()).toHaveLength(1);
    }
  }, 60_000);

  it('returns the first visit for the same request with a new code', async () => {
    const { book, visits, phone } = await setup();
    const first = await book(at(1, '10:00'));
    const again = await book(at(1, '10:00'), { code: await newCode(phone) });
    expect(again.body).toEqual(first.body);
    expect(await visits()).toHaveLength(1);
  });

  it('uses a known client, changes nothing about them and does not tell', async () => {
    const { book, business, phone, visits, clients } = await setup();
    const account = await person({ phone });
    const known = await api.db.manager.save(
      api.db.manager.create(Client, {
        business_id: business.id,
        user_id: account.id,
        first_name: 'Known',
        last_name: 'Person',
        phone,
      }),
    );
    const response = await book(at(1, '10:00'));
    const unknown = await setup();
    const usual = await unknown.book(at(1, '10:00'));
    expect(Object.keys(response.body).sort()).toEqual(Object.keys(usual.body).sort());
    expect(JSON.stringify(response.body)).not.toMatch(/Known|Person|380/);
    expect(await visits()).toMatchObject([{ client_id: known.id, created_by: null }]);
    expect(await clients()).toMatchObject([
      { first_name: 'Known', last_name: 'Person', user_id: account.id },
    ]);
  });

  it('does not link an account with the phone, but the account finds the client later', async () => {
    const { book, clients, phone, input } = await setup();
    const account = await person({ phone });
    await book(at(1, '10:00'));
    expect(await clients()).toMatchObject([{ first_name: 'Iryna', user_id: null }]);
    expect((await account.post('/bookings', input(at(2, '10:00')))).status).toBe(201);
    expect(await clients()).toMatchObject([{ first_name: 'Iryna', user_id: account.id }]);
  });

  it('creates a new client after the earlier one was deleted', async () => {
    const { book, clients, phone, manage, user } = await setup();
    const first = await book(at(1, '10:00'));
    const [before] = await clients();
    await user.patch(`${manage}/appointments/${first.body.id}/status`, { status: 'CANCELLED' });
    expect((await user.delete(`${manage}/clients/${before!.id}`)).status).toBe(204);
    expect(answer(await book(at(2, '10:00'), { code: await newCode(phone) }))).toEqual(OK);
    const [after] = await clients();
    expect(after!.id).not.toBe(before!.id);
  });

  it('is limited like a client with an account, and cannot book in a hidden business', async () => {
    const { book, phone, business } = await setup();
    for (let days = 1; days <= 5; days++) {
      const code = await newCode(phone);
      expect(answer(await book(at(days, '10:00'), { code }))).toEqual(OK);
    }
    const code = await newCode(phone);
    expect(answer(await book(at(6, '10:00'), { code }))).toEqual([409, 'BOOKING_LIMIT_REACHED']);
    await api.db.manager.update(Business, business.id, { status: 'HIDDEN' });
    expect(answer(await book(at(6, '10:00'), { code }))).toEqual([404, 'NOT_FOUND']);
  });

  it('never stores the code', async () => {
    const { book, business, code, phone } = await setup();
    await api.db.manager.insert(ReminderSettings, {
      business_id: business.id,
      offsets: [60],
      channels: ['SMS'],
      copy_to_roles: [],
    });
    const { body } = await book(at(1, '10:00'));
    const rows = [
      ...(await api.db.manager.findBy(OtpCode, { destination: phone })).map(
        ({ code_hash, purpose, destination }) => [code_hash, purpose, destination],
      ),
      ...(await api.db.manager.findBy(Notification, { appointment_id: body.id })).map(
        ({ payload, template, recipient_contact }) => [payload, template, recipient_contact],
      ),
    ];
    expect(rows).toHaveLength(2);
    // The hash is random text, in which these digits could appear by chance only.
    expect(rows[0]![0]).toMatch(/^\$argon2id\$/);
    expect(JSON.stringify(rows.slice(1))).not.toContain(code);
  });
});

describe('with codes in the log', () => {
  it('guests are offered to book', async () => {
    const { path } = await salon();
    expect((await api.send('get', `${path}/booking`)).body.guest_booking).toBe(true);
  });

  it('the API does not start in production with codes in the log', async () => {
    const before = { ...process.env };
    Object.assign(process.env, { NODE_ENV: 'production', SMS_SENDER: 'log' });
    try {
      await expect(Test.createTestingModule({ imports: [AppModule] }).compile()).rejects.toThrow(
        /SMS_SENDER=log/,
      );
    } finally {
      process.env = before;
    }
  });
});
