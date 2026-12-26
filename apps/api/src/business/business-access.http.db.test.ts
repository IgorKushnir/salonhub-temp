import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { people } from '../test/people';

let api: Api;
const make = factories(() => api.db);
const { owner, person, staff } = people(() => api);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

type Person = Awaited<ReturnType<typeof person>>;
type Method = 'get' | 'post' | 'patch' | 'delete';

describe('access to the staff, the procedures and the suggestions', () => {
  /** Method, address, body, and the status for a manager and an employee. */
  const endpoints: [Method, string, object | undefined, number, number][] = [
    ['get', '/procedures', undefined, 200, 200],
    ['post', '/procedures', { name: 'Cut', duration_min: 30, price_type: 'FREE' }, 201, 403],
    ['get', '/procedures/:procedure', undefined, 200, 200],
    ['patch', '/procedures/:procedure', { name: 'Cut' }, 200, 403],
    ['delete', '/procedures/:procedure', undefined, 204, 403],
    ['get', '/employees', undefined, 200, 200],
    ['post', '/employees', { first_name: 'Ira', last_name: 'Bila' }, 201, 403],
    ['get', '/employees/:employee', undefined, 200, 200],
    ['patch', '/employees/:employee', { position: 'Stylist' }, 200, 403],
    ['delete', '/employees/:employee', undefined, 204, 403],
    ['post', '/employees/:employee/invite', undefined, 201, 403],
    ['delete', '/employees/:employee/invite', undefined, 204, 403],
    ['get', '/catalog-suggestions', undefined, 200, 403],
    ['post', '/catalog-suggestions', { kind: 'CATEGORY', name: 'Zoo' }, 201, 403],
  ];
  let business_id: string;
  let group_id: string;
  let visitors: Record<string, Person>;
  beforeAll(async () => {
    const { user, business } = await owner();
    business_id = business.id;
    group_id = (await make.group()).id;
    visitors = {
      owner: user,
      manager: await staff(business_id, 'MANAGER'),
      employee: await staff(business_id, 'EMPLOYEE'),
      inactive: await staff(business_id, 'MANAGER', { is_active: false }),
      stranger: await person(),
    };
  });

  it.each(endpoints)('%s %s', async (method, path, body, managed, employed) => {
    const expected = {
      stranger: 404,
      inactive: 404,
      employee: employed,
      manager: managed,
      owner: managed,
    };
    const statuses: Record<string, number> = {};
    const prepare = async (name: string) => {
      const procedure = await make.procedure(business_id);
      const employee = await make.employee(business_id, { email: 'olha@example.com' });
      const url = `/businesses/${business_id}${path
        .replace(':procedure', procedure.id)
        .replace(':employee', employee.id)}`;
      if (method === 'delete' && path.endsWith('/invite')) {
        expect((await visitors.owner!.post(url)).status).toBe(201);
      }
      const values = body && {
        ...body,
        ...(path === '/procedures' && { group_id }),
        ...(path === '/catalog-suggestions' && { name: `Zoo ${name}` }),
      };
      return { url, values };
    };
    for (const [name, visitor] of Object.entries(visitors)) {
      const { url, values } = await prepare(name);
      statuses[name] = (await visitor[method](url, values)).status;
    }
    expect(statuses).toEqual(expected);
    const { url, values } = await prepare('nobody');
    expect((await api.send(method, url, { body: values })).status).toBe(401);
  });

  it('does not reach records through another business', async () => {
    const other = await owner();
    const procedure = await make.procedure(business_id);
    const employee = await make.employee(business_id, { email: 'olha@example.com' });
    for (const [method, path, body] of endpoints.filter(([, address]) => address.includes(':'))) {
      const url =
        other.url + path.replace(':procedure', procedure.id).replace(':employee', employee.id);
      expect((await other.user[method](url, body)).status, `${method} ${path}`).toBe(404);
    }
    expect((await visitors.owner!.get(`/businesses/${business_id}/employees/x`)).status).toBe(400);
  });
});
