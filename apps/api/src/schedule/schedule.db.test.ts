import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EmployeeShift, EmployeeShiftTemplate, TimeOff } from '../database/entities';
import { connect, expectSqlState } from '../test/database';
import { factories } from '../test/factories';
import { createService } from '../test/services';
import { ScheduleService } from './schedule.service';

let db: DataSource;
const make = factories(() => db);
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db?.destroy());
const service = () => createService(db, ScheduleService);

describe('staff constraints', () => {
  it('allows one owner per business', async () => {
    const { id } = await make.business();
    await make.employee(id, { role: 'OWNER' });
    await expectSqlState(make.employee(id, { role: 'OWNER' }), '23505');
    await make.employee(id, { role: 'MANAGER' });
    await make.employee(id, { role: 'MANAGER' });
  });

  it('refuses overlapping shifts of one employee', async () => {
    const { employee } = await make.salon();
    const add = (start: string, end: string, date = '2026-03-02') =>
      db.manager.insert(EmployeeShift, { employee_id: employee.id, date, start, end });
    await add('09:00', '13:00');
    await expectSqlState(add('12:00', '18:00'), '23P01');
    await add('13:00', '18:00');
    await add('12:00', '18:00', '2026-03-03');
  });
});

describe('ScheduleService', () => {
  it('generates a month from the template and keeps manual shifts', async () => {
    const { employee } = await make.salon();
    const employee_id = employee.id;
    await db.manager.insert(
      EmployeeShiftTemplate,
      [1, 2, 3, 4, 5].map((weekday) => ({ employee_id, weekday, start: '09:00', end: '18:00' })),
    );
    const manual = { employee_id, date: '2026-01-05', start: '12:00', end: '14:00' };
    await db.manager.insert(EmployeeShift, manual);

    const month = { employee_id, from: '2026-01-01', to: '2026-01-31' };
    expect(await service().generateShifts(month)).toBe(21);
    expect(await service().generateShifts(month)).toBe(0);
    const shifts = await db.manager.findBy(EmployeeShift, { employee_id });
    expect(shifts).toHaveLength(22);
    expect(new Set(shifts.map((shift) => shift.date)).size).toBe(22);
    expect(shifts.filter((shift) => shift.is_manual)).toEqual([expect.objectContaining(manual)]);
  });

  it('refuses to shorten or remove a shift under an appointment, and lists it', async () => {
    const salon = await make.salon();
    const employee_id = salon.employee.id;
    const shift = await db.manager.save(
      db.manager.create(EmployeeShift, {
        employee_id,
        date: '2026-03-02',
        start: '09:00',
        end: '18:00',
      }),
    );
    // 16:00–17:00 in Kyiv.
    const appointment = await make.appointment(salon, '2026-03-02T14:00:00Z');
    const conflict = {
      status: 409,
      response: {
        code: 'APPOINTMENTS_IN_THE_WAY',
        appointments: [expect.objectContaining({ id: appointment.id })],
      },
    };
    await expect(
      service().updateShift(shift.id, { start: '09:00', end: '16:30' }),
    ).rejects.toMatchObject(conflict);
    await expect(service().removeShift(shift.id)).rejects.toMatchObject(conflict);
    expect(await db.manager.findOneBy(EmployeeShift, { id: shift.id })).toMatchObject({
      end: '18:00',
    });

    await service().updateShift(shift.id, { start: '10:00', end: '17:00' });
    await db.manager.update('appointments', appointment.id, { status: 'CANCELLED' });
    await service().removeShift(shift.id);
    expect(await db.manager.existsBy(EmployeeShift, { id: shift.id })).toBe(false);
  });

  it('refuses time off over an appointment, and lists it', async () => {
    const salon = await make.salon();
    const appointment = await make.appointment(salon, '2026-03-02T14:00:00Z');
    const vacation = (starts_at: string, ends_at: string) =>
      service().addTimeOff({
        employee_id: salon.employee.id,
        type: 'VACATION',
        starts_at,
        ends_at,
      });
    await expect(vacation('2026-03-01T22:00:00Z', '2026-03-02T22:00:00Z')).rejects.toMatchObject({
      status: 409,
      response: { appointments: [expect.objectContaining({ id: appointment.id })] },
    });
    expect(await db.manager.countBy(TimeOff, { employee_id: salon.employee.id })).toBe(0);
    await vacation('2026-03-02T15:00:00Z', '2026-03-03T15:00:00Z');
  });
});
