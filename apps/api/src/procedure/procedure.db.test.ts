import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Category,
  EmployeeProcedure,
  Procedure,
  ProcedureGroup,
  ProcedureTemplate,
} from '../database/entities';
import { EmployeeService } from '../employee/employee.service';
import { connect, expectSqlState } from '../test/database';
import { factories } from '../test/factories';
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
    const groups = [await addGroup(a.id), await addGroup(b.id)];
    await expectSqlState(addGroup(a.id), '23505');

    const addTemplate = (group_id: string) =>
      db.manager.insert(ProcedureTemplate, { group_id, slug: 'basic', name });
    for (const group of groups) await addTemplate(group.id);
    await expectSqlState(addTemplate(groups[0]!.id), '23505');
  });
});

describe('procedure constraints', () => {
  it('checks the price against its type, and the name', async () => {
    const { id } = await make.business();
    await expectSqlState(make.procedure(id, { price_type: 'FREE', price: 50000 }), '23514');
    await expectSqlState(make.procedure(id, { price_type: 'FIXED', price: null }), '23514');
    await expectSqlState(make.procedure(id, { duration_min: 0 }), '23514');
    await expectSqlState(make.procedure(id, { custom_name: null }), '23514');
    await make.procedure(id, { price_type: 'FREE', price: null });
  });
});

describe('ProcedureService', () => {
  const service = () => new ProcedureService(db);

  it('deletes an unused procedure with its assignments', async () => {
    const { employee, procedure } = await make.salon();
    const pair = { employee_id: employee.id, procedure_id: procedure.id };
    await db.manager.insert(EmployeeProcedure, pair);
    await service().remove(procedure.id);
    expect(await db.manager.existsBy(Procedure, { id: procedure.id })).toBe(false);
    expect(await db.manager.existsBy(EmployeeProcedure, pair)).toBe(false);
  });

  it('refuses to delete a booked procedure', async () => {
    const salon = await make.salon();
    await make.appointment(salon, '2026-03-02T08:00:00Z');
    await expect(service().remove(salon.procedure.id)).rejects.toMatchObject({
      status: 409,
      response: { code: 'PROCEDURE_IN_USE' },
    });
    expect(await db.manager.existsBy(Procedure, { id: salon.procedure.id })).toBe(true);
  });

  it('offers only active online procedures with a bookable performer', async () => {
    const { business, employee, procedure } = await make.salon();
    const hiddenEmployee = await make.employee(business.id, { bookable: false });
    const add = async (values: Partial<Procedure>, employee_id = employee.id) => {
      const { id } = await make.procedure(business.id, values);
      await db.manager.insert(EmployeeProcedure, { employee_id, procedure_id: id });
      return id;
    };
    const offered = await add({});
    await add({ status: 'PENDING' });
    await add({ status: 'INACTIVE' });
    await add({ online_booking: false });
    await add({}, hiddenEmployee.id);
    const ids = (await service().listBookable(business.id)).map((item) => item.id);
    expect(ids).toEqual([offered]);
    expect(ids).not.toContain(procedure.id); // Nobody performs it.
  });
});

describe('EmployeeService', () => {
  it('assigns procedures of the same business once', async () => {
    const [salon, other] = await Promise.all([make.salon(), make.salon()]);
    const service = new EmployeeService(db);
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
  });
});
