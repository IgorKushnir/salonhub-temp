import { describe, expect, it } from 'vitest';
import {
  assertCanChangeRole,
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
  it('lets only the owner change the owner role', () => {
    expect(() => assertCanChangeRole(manager, 'EMPLOYEE', 'MANAGER')).not.toThrow();
    expect(() => assertCanChangeRole(manager, 'OWNER', 'MANAGER')).toThrow('owner role');
    expect(() => assertCanChangeRole(manager, 'MANAGER', 'OWNER')).toThrow('owner role');
    expect(() => assertCanChangeRole(owner, 'MANAGER', 'OWNER')).not.toThrow();
    expect(() => assertCanChangeRole(employee, 'EMPLOYEE', 'MANAGER')).toThrow();
  });
});
