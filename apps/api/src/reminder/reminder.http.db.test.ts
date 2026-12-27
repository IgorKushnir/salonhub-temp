import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const { owner, staff } = people(() => api);

// The test API has no SMS sender (SMS_SENDER is empty), so no channel can be turned on here.
const settings = {
  offsets: [1440, 120],
  channels: [],
  copy_to_roles: ['MANAGER'],
};

async function salon() {
  const { user, url } = await owner();
  return { user, url };
}

describe('visit reminders', () => {
  it('shows a switched-off page for a new business', async () => {
    const { user, url } = await salon();
    const read = await user.get(`${url}/reminder-settings`);
    expect(read.status).toBe(200);
    expect(read.body).toEqual({ offsets: [], channels: [], copy_to_roles: [] });
  });

  it('saves the settings and reads them back', async () => {
    const { user, url } = await salon();
    const saved = await user.put(`${url}/reminder-settings`, settings);
    expect(saved.status).toBe(200);
    expect(saved.body).toEqual(settings);
    expect((await user.get(`${url}/reminder-settings`)).body).toEqual(settings);
  });

  it('offers no channel without a sender, so a channel cannot be turned on', async () => {
    const { user, url } = await salon();
    const channels = await user.get(`${url}/reminder-channels`);
    expect(channels.status).toBe(200);
    expect(channels.body).toEqual([]);
  });

  it('refuses a channel without a provider and stores nothing', async () => {
    const { user, url } = await salon();
    const response = await user.put(`${url}/reminder-settings`, {
      ...settings,
      channels: ['EMAIL'],
    });
    expect(response.status).toBe(422);
    expect((await user.get(`${url}/reminder-settings`)).body).toEqual({
      offsets: [],
      channels: [],
      copy_to_roles: [],
    });
  });

  it('refuses an employee', async () => {
    const { business, url } = await owner();
    const employee = await staff(business.id, 'EMPLOYEE');
    expect(answer(await employee.get(`${url}/reminder-settings`))[0]).toBe(403);
    expect(answer(await employee.put(`${url}/reminder-settings`, settings))[0]).toBe(403);
  });
});
