import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BusinessAccessService } from '../business/business-access.service';
import {
  Category,
  Employee,
  EmployeeProcedure,
  Procedure,
  ProcedureGroup,
} from '../database/entities';
import { EmployeeService } from '../employee/employee.service';
import { connect, expectSqlState } from '../test/database';
import { factories } from '../test/factories';
import { DisabledImageStorage } from '../media/image-storage';
import { MediaService } from '../media/media.service';
import { ProcedureService } from './procedure.service';

let db: DataSource;
const make = factories(() => db);
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db?.destroy());

describe('catalog constraints', () => {
  it('keeps slugs unique among siblings only', async () => {
    const [a, b] = await Promise.all([make.category(), make.category()]);
    const { name } = a;
    await expectSqlState(db.manager.insert(Category, { slug: a.slug, name }), '23505');

    const addGroup = (category_id: string) =>
      db.manager.save(db.manager.create(ProcedureGroup, { category_id, slug: 'basic', name }));
    await addGroup(a.id);
    await addGroup(b.id);
    await expectSqlState(addGroup(a.id), '23505');
  });

  it('allows the closest category only for a suggested category', async () => {
    const [business, { id: category }] = await Promise.all([make.business(), make.category()]);
    const suggest = (kind: string, category_id: string | null) =>
      db.query(
        `INSERT INTO catalog_suggestions (business_id, kind, category_id, nearest_category_id, name)
         VALUES ($1, $2, $3, $4, $2)`,
        [business.id, kind, category_id, category],
      );
    await expectSqlState(suggest('GROUP', category), '23514');
    await suggest('CATEGORY', null);
  });
});

describe('procedure constraints', () => {
  it('checks the price against its type, and the name', async () => {
    const { id } = await make.business();
    await expectSqlState(make.procedure(id, { price_type: 'FREE', price: 50000 }), '23514');
    await expectSqlState(make.procedure(id, { price_type: 'FIXED', price: null }), '23514');
    await expectSqlState(make.procedure(id, { duration_min: 0 }), '23514');
    await expectSqlState(make.procedure(id, { name: null as never }), '23502');
    await make.procedure(id, { price_type: 'FREE', price: null });
  });
});

describe('active and deleted flags', () => {
  it('never lets an owner be inactive or a deleted record be active', async () => {
    const { employee, procedure, business } = await make.salon();
    const owner = await make.employee(business.id, { role: 'OWNER' });
    const set = (table: string, id: string, values: string) =>
      db.query(`UPDATE ${table} SET ${values} WHERE id = $1`, [id]);
    await expectSqlState(set('employees', owner.id, 'is_active = false'), '23514');
    await expectSqlState(set('employees', employee.id, 'deleted_at = now()'), '23514');
    await expectSqlState(set('procedures', procedure.id, 'deleted_at = now()'), '23514');
    await set('employees', employee.id, 'deleted_at = now(), is_active = false');
    await expectSqlState(set('employees', employee.id, 'is_active = true'), '23514');
    await set('procedures', procedure.id, `deleted_at = now(), status = 'INACTIVE'`);
    await expectSqlState(set('procedures', procedure.id, `status = 'ACTIVE'`), '23514');
  });

  it('links a user to one record per business, not counting deleted ones', async () => {
    const [business, other, user] = await Promise.all([
      make.business(),
      make.business(),
      make.user(),
    ]);
    const link = (business_id: string) => make.employee(business_id, { user_id: user.id });
    const { id } = await link(business.id);
    await link(other.id);
    await expectSqlState(link(business.id), '23505');
    await db.manager.update(Employee, id, { is_active: false, deleted_at: new Date() });
    await link(business.id);
  });
});

describe('ProcedureService', () => {
  const service = () =>
    new ProcedureService(
      db,
      new BusinessAccessService(db),
      new MediaService(db, new DisabledImageStorage()),
    );

  it('offers only active online procedures with an active bookable performer', async () => {
    const { business, employee, procedure } = await make.salon();
    const hiddenEmployee = await make.employee(business.id, { bookable: false });
    const inactiveEmployee = await make.employee(business.id, { is_active: false });
    const add = async (values: Partial<Procedure>, employee_id = employee.id) => {
      const { id } = await make.procedure(business.id, values);
      await db.manager.insert(EmployeeProcedure, { employee_id, procedure_id: id });
      return id;
    };
    const offered = await add({});
    await add({ status: 'INACTIVE' });
    await add({ online_booking: false });
    await add({}, hiddenEmployee.id);
    await add({}, inactiveEmployee.id);
    const ids = (await service().listBookable(business.id)).map((item) => item.id);
    expect(ids).toEqual([offered]);
    expect(ids).not.toContain(procedure.id); // Nobody performs it.
  });
});

describe('EmployeeService', () => {
  it('assigns procedures of the same business once', async () => {
    const [salon, other] = await Promise.all([make.salon(), make.salon()]);
    const service = new EmployeeService(
      db,
      new BusinessAccessService(db),
      new MediaService(db, new DisabledImageStorage()),
    );
    const pair = { employee_id: salon.employee.id, procedure_id: salon.procedure.id };
    await service.assignProcedure({ ...pair, price: 120000 });
    expect(await db.manager.findOneBy(EmployeeProcedure, pair)).toMatchObject({
      price: 120000,
      duration_min: null,
    });
    await expectSqlState(service.assignProcedure(pair), '23505');
    await expect(
      service.assignProcedure({ ...pair, procedure_id: other.procedure.id }),
    ).rejects.toMatchObject({ response: { code: 'OTHER_BUSINESS' } });
    await db.manager.update(Procedure, salon.procedure.id, {
      status: 'INACTIVE',
      deleted_at: new Date(),
    });
    await expect(service.assignProcedure(pair)).rejects.toMatchObject({ status: 404 });
  });
});
