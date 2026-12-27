import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { people } from '../test/people';
import { inDays, salons } from '../test/salon';

let api: Api;
const make = factories(() => api.db);
const { owner, person, staff } = people(() => api);
const salon = salons(() => api);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

type Person = Awaited<ReturnType<typeof person>>;
type Method = 'get' | 'post' | 'patch' | 'delete';

describe('access to the staff, the procedures, the suggestions, the clients and the visits', () => {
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
    ['get', '/clients', undefined, 200, 403],
    ['post', '/clients', { first_name: 'Ira' }, 201, 403],
    ['get', '/clients/:client', undefined, 200, 403],
    ['patch', '/clients/:client', { first_name: 'Ira' }, 200, 403],
    ['delete', '/clients/:client', undefined, 204, 403],
  ];
  let business_id: string;
  let group_id: string;
  let nearest_category_id: string;
  let visitors: Record<string, Person>;
  beforeAll(async () => {
    const { user, business } = await owner();
    business_id = business.id;
    ({ id: group_id, category_id: nearest_category_id } = await make.group());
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
        .replace(':employee', employee.id)
        .replace(':client', (await make.client(business_id)).id)}`;
      if (method === 'delete' && path.endsWith('/invite')) {
        expect((await visitors.owner!.post(url)).status).toBe(201);
      }
      const values = body && {
        ...body,
        ...(path === '/procedures' && { group_id }),
        ...(path === '/catalog-suggestions' && { name: `Zoo ${name}`, nearest_category_id }),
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
    const client = await make.client(business_id);
    for (const [method, path, body] of endpoints.filter(([, address]) => address.includes(':'))) {
      const url =
        other.url +
        path
          .replace(':procedure', procedure.id)
          .replace(':employee', employee.id)
          .replace(':client', client.id);
      expect((await other.user[method](url, body)).status, `${method} ${path}`).toBe(404);
    }
    expect((await visitors.owner!.get(`/businesses/${business_id}/employees/x`)).status).toBe(400);
  });
});

describe('access to the visits', () => {
  /** Method, address, body, and the status for a manager, the performing and another employee. */
  const endpoints: [Method, string, object | undefined, number, number, number][] = [
    ['get', '/appointments', undefined, 200, 200, 200],
    ['post', '/appointments', { new_client: { first_name: 'Ira' } }, 201, 201, 403],
    ['get', '/appointments/calendar?from=2026-03-02&to=2026-03-08', undefined, 200, 200, 200],
    ['get', '/appointments/:visit', undefined, 200, 200, 404],
    ['patch', '/appointments/:visit', { comment: 'x' }, 200, 200, 404],
    ['patch', '/appointments/:visit/status', { status: 'CANCELLED' }, 200, 200, 404],
    ['get', '/employees/:employee/busy-times?date=2026-03-02', undefined, 200, 200, 403],
  ];

  it.each(endpoints)('%s %s', async (method, path, body, managed, performing, colleague) => {
    const { user, business, colleague: performer, visit, ...rest } = await salon();
    const employee_id = performer.employee_id;
    const visitors: Record<string, [Pick<Person, Method>, number]> = {
      owner: [user, managed],
      manager: [rest.manager, managed],
      performer: [performer, performing],
      colleague: [await staff(business.id, 'EMPLOYEE'), colleague],
      inactive: [await staff(business.id, 'MANAGER', { is_active: false }), 404],
      stranger: [await person(), 404],
    };
    const prepare = async (day: number) => {
      const starts_at = inDays(day);
      const { id } = await visit(starts_at, { employee_id });
      return {
        url: rest.url + path.replace(':visit', id).replace(':employee', employee_id),
        values:
          method === 'post'
            ? { ...body, employee_id, procedure_id: rest.procedure.id, starts_at: inDays(day + 50) }
            : body,
      };
    };
    const statuses: Record<string, number> = {};
    for (const [i, [name, [visitor]]] of Object.entries(visitors).entries()) {
      const { url, values } = await prepare(i + 1);
      statuses[name] = (await visitor[method](url, values)).status;
    }
    expect(statuses).toEqual(
      Object.fromEntries(Object.entries(visitors).map(([name, [, status]]) => [name, status])),
    );
    const { url, values } = await prepare(20);
    expect((await api.send(method, url, { body: values })).status).toBe(401);

    // Not through another business either.
    const foreign = await owner();
    if (path.includes(':')) {
      const address = url.replace(rest.url, foreign.url);
      expect((await foreign.user[method](address, values)).status).toBe(404);
    }
  });
});
