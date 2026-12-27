import type { EmployeeRole, RegisterUserInput } from '@salonhub/shared';
import { expect } from 'vitest';
import { type Business, User } from '../database/entities';
import { uniqueSlug } from './database';
import { factories } from './factories';
import type { Api } from './http';

/** Signed-in people of an API under test, and the businesses they work in. */
export function people(getApi: () => Api) {
  const make = factories(() => getApi().db);

  async function person(values: Partial<RegisterUserInput> = {}) {
    const { user, tokens } = await getApi().register(values);
    const token = tokens.access_token;
    const call =
      (method: 'get' | 'post' | 'put' | 'patch' | 'delete') => (url: string, body?: object) =>
        getApi().send(method, url, { token, body });
    return {
      id: user.id,
      email: user.email!,
      token,
      get: call('get'),
      post: call('post'),
      put: call('put'),
      patch: call('patch'),
      delete: call('delete'),
    };
  }

  /** A person with the right, given directly in the database. */
  async function admin(values: Partial<RegisterUserInput> = {}) {
    const user = await person(values);
    await getApi().db.manager.update(User, user.id, { is_admin: true });
    return user;
  }

  const input = async (values: object = {}) => ({
    type: 'SALON',
    name: 'Nails by Anna',
    slug: uniqueSlug('nails'),
    category_id: (await make.category()).id,
    ...values,
  });

  /** An owner with a business created through the API. */
  async function owner(values: object = {}) {
    const user = await person();
    const response = await user.post('/businesses', await input(values));
    expect(response.status).toBe(201);
    const business = response.body as Business;
    return { user, business, url: `/businesses/${business.id}` };
  }

  /** A person who works in the business, with the id of their employee record. */
  async function staff(
    business_id: string,
    role: Exclude<EmployeeRole, 'OWNER'>,
    values: { is_active?: boolean } = {},
  ) {
    const user = await person();
    const { id } = await make.employee(business_id, { user_id: user.id, role, ...values });
    return { ...user, employee_id: id };
  }

  return { person, admin, input, owner, staff };
}

/** Status and error code of a response. */
export const answer = (response: { status: number; body: { code?: string } }) => [
  response.status,
  response.body.code,
];
