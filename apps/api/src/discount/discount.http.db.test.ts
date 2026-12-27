import type { Discount } from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Discount as DiscountRow } from '../database/entities';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const { owner, staff, person } = people(() => api);

const list = [
  { name: 'New clients', type: 'PERCENT', size: 20 },
  { name: 'Loyal', type: 'FIXED_AMOUNT', size: 20000 },
];

async function salon() {
  const { user, business, url } = await owner();
  return { user, business, url: `${url}/discounts` };
}

describe('discount list', () => {
  it('saves the list in order, with the business currency for a fixed amount', async () => {
    const { user, business, url } = await salon();
    const saved = await user.put(url, { discounts: list });
    expect(saved.status).toBe(200);
    expect(saved.body).toEqual([
      { id: expect.any(String), name: 'New clients', type: 'PERCENT', size: 20, currency: null, position: 0 },
      { id: expect.any(String), name: 'Loyal', type: 'FIXED_AMOUNT', size: 20000, currency: business.currency, position: 1 },
    ]);
    const read = await user.get(url);
    expect(read.body).toEqual(saved.body);
  });

  it('replaces the whole list on save', async () => {
    const { user, url, business } = await salon();
    await user.put(url, { discounts: list });
    const saved = await user.put(url, { discounts: [{ name: 'Only', type: 'PERCENT', size: 5 }] });
    expect(saved.status).toBe(200);
    expect((saved.body as Discount[]).map((item) => item.name)).toEqual(['Only']);
    const rows = await api.db.manager.findBy(DiscountRow, { business_id: business.id });
    expect(rows.map((row) => row.name)).toEqual(['Only']);
  });

  it('saves an empty list', async () => {
    const { user, url } = await salon();
    await user.put(url, { discounts: list });
    const saved = await user.put(url, { discounts: [] });
    expect(saved.status).toBe(200);
    expect(saved.body).toEqual([]);
  });

  it('rejects an invalid row and changes nothing', async () => {
    const { user, url, business } = await salon();
    await user.put(url, { discounts: list });
    const response = await user.put(url, {
      discounts: [{ name: 'Too big', type: 'PERCENT', size: 101 }],
    });
    expect(response.status).toBe(400);
    const rows = await api.db.manager.findBy(DiscountRow, { business_id: business.id });
    expect(rows.map((row) => row.name).sort()).toEqual(['Loyal', 'New clients']);
  });

  it('rejects repeated names in one list', async () => {
    const { user, url } = await salon();
    const response = await user.put(url, {
      discounts: [
        { name: 'Same', type: 'PERCENT', size: 10 },
        { name: 'Same', type: 'PERCENT', size: 15 },
      ],
    });
    expect(response.status).toBe(400);
  });

  it('lets a manager read and save the list', async () => {
    const { business, url } = await salon();
    const manager = await staff(business.id, 'MANAGER');
    expect((await manager.get(url)).status).toBe(200);
    expect((await manager.put(url, { discounts: list })).status).toBe(200);
  });

  it('refuses an employee to read or save the list', async () => {
    const { business, url } = await salon();
    const employee = await staff(business.id, 'EMPLOYEE');
    expect(answer(await employee.get(url))[0]).toBe(403);
    expect(answer(await employee.put(url, { discounts: list }))[0]).toBe(403);
  });

  it('does not show the list to someone who does not work in the business', async () => {
    const { url } = await salon();
    const stranger = await person();
    expect(answer(await stranger.get(url))[0]).toBe(404);
  });
});
