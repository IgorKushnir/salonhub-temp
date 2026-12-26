import { describe, expect, it } from 'vitest';
import {
  assertCanDeleteEmployee,
  assertCanEditEmployee,
  assertCanManage,
  assertCanManageSchedule,
  assertIsOwner,
} from './permissions';

const owner = { employee_id: 'o', role: 'OWNER' as const };
const manager = { employee_id: 'm', role: 'MANAGER' as const };
const employee = { employee_id: 'e', role: 'EMPLOYEE' as const };

describe('role permissions', () => {
  it('lets employees change only their own schedule', () => {
    expect(() => assertCanManageSchedule(employee, 'e')).not.toThrow();
    expect(() => assertCanManageSchedule(employee, 'x')).toThrow('colleague');
    expect(() => assertCanManageSchedule(manager, 'x')).not.toThrow();
  });
  it('lets owners and managers manage the business', () => {
    expect(() => assertCanManage(owner)).not.toThrow();
    expect(() => assertCanManage(manager)).not.toThrow();
    expect(() => assertCanManage(employee)).toThrow();
  });
  it('lets only the owner delete the business', () => {
    expect(() => assertIsOwner(owner)).not.toThrow();
    expect(() => assertIsOwner(manager)).toThrow('Only the owner');
    expect(() => assertIsOwner(employee)).toThrow('Only the owner');
  });

  const record = (actor: { employee_id: string; role: 'OWNER' | 'MANAGER' | 'EMPLOYEE' }) => ({
    id: actor.employee_id,
    role: actor.role,
  });
  const colleague = { id: 'x', role: 'EMPLOYEE' as const };
  const hours = { weekly_hours: [] };

  it('lets employees edit only their own hours', () => {
    expect(() => assertCanEditEmployee(employee, record(employee), hours)).not.toThrow();
    expect(() => assertCanEditEmployee(employee, colleague, hours)).toThrow('colleague');
    const more = { ...hours, position: 'Stylist' };
    expect(() => assertCanEditEmployee(employee, record(employee), more)).toThrow('working hours');
  });
  it("protects the owner's record from managers", () => {
    expect(() => assertCanEditEmployee(manager, record(owner), hours)).toThrow('Only the owner');
    expect(() => assertCanEditEmployee(owner, record(owner), hours)).not.toThrow();
    expect(() => assertCanDeleteEmployee(manager, record(owner))).toThrow('Only the owner');
  });
  it.each([
    ['owner', owner],
    ['manager', manager],
  ])('stops the %s from locking themselves out', (_, actor) => {
    const self = record(actor);
    const refused = { response: { code: 'OWN_RECORD' } };
    const attempt = (update: object) => {
      try {
        assertCanEditEmployee(actor, self, update);
        return null;
      } catch (error) {
        return error;
      }
    };
    expect(attempt({ is_active: false })).toMatchObject(refused);
    expect(attempt({ role: 'EMPLOYEE' })).toMatchObject(refused);
    // Values that stay the same are fine.
    expect(attempt({ role: actor.role, is_active: true, position: 'Boss' })).toBeNull();
    expect(() => assertCanDeleteEmployee(actor, self)).toThrow('your own record');
  });
  it('lets owners and managers change and delete colleagues', () => {
    for (const actor of [owner, manager]) {
      const update = { role: 'MANAGER' as const, is_active: false };
      expect(() => assertCanEditEmployee(actor, colleague, update)).not.toThrow();
      expect(() => assertCanDeleteEmployee(actor, colleague)).not.toThrow();
    }
    expect(() => assertCanDeleteEmployee(employee, colleague)).toThrow();
  });
});
