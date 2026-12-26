import { EmployeeProcedure, ReminderSettings } from '../database/entities';
import { factories } from './factories';
import type { Api } from './http';
import { people } from './people';

export const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

/** A business of a signed-in owner, with a colleague, a procedure of 60 + 10 minutes and a client. */
export function salons(getApi: () => Api) {
  const make = factories(() => getApi().db);
  const { owner, staff } = people(getApi);

  return async function salon() {
    const { user, business, url } = await owner();
    const [employee, procedure, client, colleague, manager] = await Promise.all([
      make.employee(business.id),
      make.procedure(business.id),
      make.client(business.id),
      staff(business.id, 'EMPLOYEE'),
      staff(business.id, 'MANAGER'),
    ]);
    const db = getApi().db.manager;
    const assign = (employee_id: string, procedure_id = procedure.id, values: object = {}) =>
      db.insert(EmployeeProcedure, { employee_id, procedure_id, ...values });
    await assign(employee.id);
    await assign(colleague.employee_id);
    return {
      user,
      business,
      url,
      employee,
      procedure,
      client,
      /** Signed in, with the role `EMPLOYEE`, and performs the procedure. */
      colleague,
      manager,
      assign,
      /** Books directly in the database. */
      visit: (starts_at: string, values: Parameters<typeof make.appointment>[2] = {}) =>
        make.appointment({ business, employee, procedure, client }, starts_at, values),
      /** One SMS a day before each visit. */
      remind: () =>
        db.insert(ReminderSettings, {
          business_id: business.id,
          offsets: [1440],
          channels: ['SMS'],
          copy_to_roles: [],
        }),
    };
  };
}
