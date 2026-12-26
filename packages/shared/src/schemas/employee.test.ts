import { describe, expect, it } from 'vitest';
import { inviteExpiresAt, resolveInviteStatus } from '../rules/employee';
import { expectValid, ID, ID2, issues, NOW } from '../test/helpers';
import {
  AssignProcedureSchema,
  CreateEmployeeSchema,
  EmployeeFormSchema,
  EmployeeProcedureSchema,
  EmployeeSchema,
  InviteTokenInputSchema,
  StaffEmployeeSchema,
  UpdateEmployeeSchema,
} from './employee';

describe('employees', () => {
  const employee = { first_name: 'Olha', last_name: 'Koval' };

  it('defaults to a bookable employee without an account', () => {
    expect(CreateEmployeeSchema.parse(employee)).toEqual({
      ...employee,
      role: 'EMPLOYEE',
      bookable: true,
    });
    const stored = {
      ...employee,
      id: ID2,
      business_id: ID,
      user_id: null,
      is_active: true,
      role: 'EMPLOYEE',
      bookable: true,
      position: null,
      phone: null,
      email: null,
      start_date: '2026-01-05',
    };
    expectValid(EmployeeSchema, stored);
    expectValid(StaffEmployeeSchema, {
      ...stored,
      procedure_ids: [ID],
      weekly_hours: [{ weekday: 1, start: '09:00', end: '18:00' }],
      invite: null,
    });
  });
  it('cannot add a second owner or move an employee to another business', () => {
    expect(issues(CreateEmployeeSchema, { ...employee, role: 'OWNER' })).toEqual(['role']);
    expect(issues(UpdateEmployeeSchema, { role: 'OWNER' })).toEqual(['role']);
    expect(CreateEmployeeSchema.safeParse({ ...employee, business_id: ID }).success).toBe(false);
    expect(UpdateEmployeeSchema.safeParse({ user_id: ID }).success).toBe(false);
  });
  it('sends only the changed fields', () => {
    expect(UpdateEmployeeSchema.parse({ is_active: false, phone: null })).toEqual({
      is_active: false,
      phone: null,
    });
  });

  const day = { weekday: 1, start: '09:00', end: '18:00' };
  it.each([
    ['weekly_hours.0.end', { weekly_hours: [{ ...day, end: '09:00' }] }],
    ['weekly_hours.0.end', { weekly_hours: [{ ...day, start: '22:00', end: '06:00' }] }],
    ['weekly_hours.1.weekday', { weekly_hours: [day, { ...day, start: '19:00', end: '20:00' }] }],
    ['weekly_hours.0.weekday', { weekly_hours: [{ ...day, weekday: 8 }] }],
    ['procedure_ids.1', { procedure_ids: [ID, ID] }],
  ])('rejects %s in %o', (path, extra) => {
    expect(issues(CreateEmployeeSchema, { ...employee, ...extra })).toEqual([path]);
    expect(issues(UpdateEmployeeSchema, extra)).toEqual([path]);
  });
});

describe('employee form', () => {
  const day = { weekday: 1, opens_at: '09:00', closes_at: '18:00', is_closed: false };
  const rest = {
    first_name: ' Olha ',
    last_name: 'Koval',
    role: 'EMPLOYEE',
    bookable: true,
    is_active: true,
    position: '',
    phone: '',
    email: ' ',
    start_date: null,
    procedure_ids: [ID],
  };
  const form = {
    ...rest,
    days: [day, { weekday: 2, opens_at: null, closes_at: null, is_closed: true }],
  };

  it('turns empty texts into nothing and leaves the days off out', () => {
    expect(EmployeeFormSchema.parse(form)).toEqual({
      ...rest,
      first_name: 'Olha',
      position: null,
      phone: null,
      email: null,
      weekly_hours: [{ weekday: 1, start: '09:00', end: '18:00' }],
    });
  });

  it.each([
    ['first_name', { first_name: ' ' }],
    ['email', { email: 'olha' }],
    ['phone', { phone: '+38050' }],
    ['days.0.closes_at', { days: [{ ...day, closes_at: '08:00' }] }],
  ])('reports %s for %o', (path, extra) => {
    expect(issues(EmployeeFormSchema, { ...form, ...extra })).toEqual([path]);
  });
});

describe('invites', () => {
  it('needs a whole token', () => {
    expectValid(InviteTokenInputSchema, { token: 'a'.repeat(43) });
    expect(issues(InviteTokenInputSchema, { token: 'short' })).toEqual(['token']);
  });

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
