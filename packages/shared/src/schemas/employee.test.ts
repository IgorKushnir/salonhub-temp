import { describe, expect, it } from 'vitest';
import { inviteExpiresAt, resolveInviteStatus } from '../rules/employee';
import { expectValid, ID, ID2, issues, NOW } from '../test/helpers';
import {
  AssignProcedureSchema,
  CreateEmployeeSchema,
  EmployeeProcedureSchema,
  EmployeeSchema,
} from './employee';

describe('employees', () => {
  const employee = { business_id: ID, first_name: 'Olha', last_name: 'Koval' };

  it('defaults to a bookable employee without an account', () => {
    expect(CreateEmployeeSchema.parse(employee)).toEqual({
      ...employee,
      role: 'EMPLOYEE',
      bookable: true,
    });
    expectValid(EmployeeSchema, {
      ...employee,
      id: ID2,
      user_id: null,
      role: 'EMPLOYEE',
      bookable: true,
      position: null,
      phone: null,
      email: null,
      start_date: '2026-01-05',
    });
  });
  it('cannot add a second owner', () => {
    expect(issues(CreateEmployeeSchema, { ...employee, role: 'OWNER' })).toEqual(['role']);
  });
});

describe('invites', () => {
  const issued = new Date(NOW);
  const invite = { status: 'PENDING' as const, expires_at: inviteExpiresAt(issued) };

  it('expires at exactly 7 days', () => {
    const week = issued.getTime() + 7 * 86_400_000;
    expect(resolveInviteStatus(invite, new Date(week - 1))).toBe('PENDING');
    expect(resolveInviteStatus(invite, new Date(week))).toBe('EXPIRED');
  });
  it('keeps final statuses', () => {
    expect(resolveInviteStatus({ ...invite, status: 'ACCEPTED' }, issued)).toBe('ACCEPTED');
    expect(resolveInviteStatus({ ...invite, status: 'REVOKED' }, issued)).toBe('REVOKED');
  });
});

describe('employee procedures', () => {
  const pair = { employee_id: ID, procedure_id: ID2 };

  it('has optional, positive overrides', () => {
    expectValid(AssignProcedureSchema, pair);
    expectValid(AssignProcedureSchema, { ...pair, price: 120000, duration_min: 90 });
    expectValid(EmployeeProcedureSchema, { ...pair, price: null, duration_min: null });
    expect(issues(AssignProcedureSchema, { ...pair, price: 0 })).toEqual(['price']);
    expect(issues(AssignProcedureSchema, { ...pair, duration_min: 0 })).toEqual(['duration_min']);
  });
});
