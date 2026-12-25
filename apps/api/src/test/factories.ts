import { snapshotAppointment } from '@salonhub/shared';
import type { DataSource, DeepPartial } from 'typeorm';
import {
  Appointment,
  Business,
  Category,
  City,
  Client,
  Employee,
  Procedure,
  ProcedureGroup,
  User,
} from '../database/entities';
import { uniqueSlug } from './database';

/** Inserts valid rows. Every row is unique, so test files can share one database in parallel. */
export function factories(getDataSource: () => DataSource) {
  const name = { en: 'Name', ua: 'Назва' };
  const save = async <T extends object>(
    entity: new () => T,
    values: DeepPartial<NoInfer<T>>,
  ): Promise<T> => {
    const { manager } = getDataSource();
    return manager.save(manager.create(entity, values));
  };

  const make = {
    user: (values: DeepPartial<User> = {}) =>
      save(User, {
        email: `${uniqueSlug('user')}@example.com`,
        first_name: 'Anna',
        last_name: 'Koval',
        ...values,
      }),
    city: () => save(City, { slug: uniqueSlug('city'), name }),
    category: () => save(Category, { slug: uniqueSlug('category'), name }),
    group: async () =>
      save(ProcedureGroup, {
        category_id: (await make.category()).id,
        slug: uniqueSlug('group'),
        name,
      }),
    business: async (values: DeepPartial<Business> = {}) =>
      save(Business, {
        owner_id: values.owner_id ?? (await make.user()).id,
        category_id: values.category_id ?? (await make.category()).id,
        type: 'SALON',
        name: 'Nails by Anna',
        slug: uniqueSlug('business'),
        ...values,
      }),
    employee: (business_id: string, values: DeepPartial<Employee> = {}) =>
      save(Employee, {
        business_id,
        first_name: 'Olha',
        last_name: 'Koval',
        role: 'EMPLOYEE',
        ...values,
      }),
    procedure: async (business_id: string, values: DeepPartial<Procedure> = {}) =>
      save(Procedure, {
        business_id,
        group_id: values.group_id ?? (await make.group()).id,
        custom_name: 'Manicure',
        duration_min: 60,
        buffer_after_min: 10,
        price: 80000,
        price_type: 'FIXED',
        status: 'ACTIVE',
        ...values,
      }),
    client: (business_id: string, values: DeepPartial<Client> = {}) =>
      save(Client, { business_id, name: 'Ira', ...values }),
    /** A business with everything an appointment needs. */
    salon: async (values: DeepPartial<Business> = {}) => {
      const business = await make.business(values);
      const [employee, procedure, user] = await Promise.all([
        make.employee(business.id),
        make.procedure(business.id),
        make.user(),
      ]);
      const client = await make.client(business.id, { user_id: user.id });
      return { business, employee, procedure, client, user };
    },
    appointment: (
      salon: { business: Business; employee: Employee; procedure: Procedure; client: Client },
      starts_at: string,
      values: DeepPartial<Appointment> = {},
    ) =>
      save(Appointment, {
        ...snapshotAppointment(new Date(starts_at), salon.procedure, null, 'UAH'),
        business_id: salon.business.id,
        employee_id: salon.employee.id,
        procedure_id: salon.procedure.id,
        client_id: salon.client.id,
        source: 'MANUAL',
        created_by: salon.business.owner_id,
        ...values,
      }),
  };
  return make;
}
