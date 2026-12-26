import { describe, expect, it } from 'vitest';
import { canTransitionAppointmentStatus, snapshotAppointment } from '../rules/appointment';
import { expectValid, ID, ID2, issues, NOW } from '../test/helpers';
import {
  AppointmentQuerySchema,
  AppointmentSchema,
  CalendarQuerySchema,
  ClientAppointmentSchema,
  CreateManualAppointmentSchema,
  UpdateAppointmentSchema,
  VisitFormSchema,
} from './appointment';
import {
  ClientFormSchema,
  ClientSchema,
  ClientSelfSchema,
  CreateClientSchema,
  UpdateClientSchema,
} from './client';

describe('clients', () => {
  it('requires only a first name', () => {
    expect(issues(CreateClientSchema, { last_name: 'Bila' })).toEqual(['first_name']);
    expect(issues(CreateClientSchema, { first_name: ' ' })).toEqual(['first_name']);
    expectValid(CreateClientSchema, { first_name: 'Ira' });
    // The address of the request names the business.
    expect(issues(CreateClientSchema, { first_name: 'Ira', business_id: ID })).toEqual(['']);
  });
  it('can clear everything but the first name', () => {
    expectValid(UpdateClientSchema, { last_name: null, phone: null, email: null, notes: null });
    expect(issues(UpdateClientSchema, { first_name: null })).toEqual(['first_name']);
  });
  it('reads empty texts of the form as not set', () => {
    const form = { first_name: ' Ira ', last_name: '', phone: '', email: ' ', notes: '' };
    expect(ClientFormSchema.parse(form)).toEqual({
      first_name: 'Ira',
      last_name: null,
      phone: null,
      email: null,
      notes: null,
    });
    expect(issues(ClientFormSchema, { ...form, phone: '+38050' })).toEqual(['phone']);
    expect(issues(ClientFormSchema, { ...form, email: 'ira' })).toEqual(['email']);
  });
  it('keeps notes out of the client view', () => {
    const client = {
      id: ID,
      business_id: ID,
      user_id: null,
      first_name: 'Ira',
      last_name: null,
      phone: null,
      email: null,
      notes: 'VIP',
      created_at: NOW,
    };
    expect(ClientSchema.parse(client).notes).toBe('VIP');
    expect(ClientSelfSchema.parse(client)).not.toHaveProperty('notes');
    expect(ClientAppointmentSchema.shape).not.toHaveProperty('notes');
    // The comment is for the team.
    expect(ClientAppointmentSchema.shape).not.toHaveProperty('comment');
  });
});

describe('appointments', () => {
  const appointment = {
    id: ID,
    business_id: ID,
    employee_id: ID,
    client_id: ID,
    procedure_id: ID,
    starts_at: '2026-01-06T10:00:00Z',
    ends_at: '2026-01-06T11:00:00Z',
    buffer_end_at: '2026-01-06T11:10:00Z',
    price: 80000,
    currency: 'UAH',
    duration_min: 60,
    buffer_after_min: 10,
    status: 'SCHEDULED',
    source: 'ONLINE',
    comment: null,
    created_by: ID,
    created_at: NOW,
  };

  it('orders its times', () => {
    expectValid(AppointmentSchema, appointment);
    expectValid(AppointmentSchema, { ...appointment, buffer_end_at: appointment.ends_at });
    expect(issues(AppointmentSchema, { ...appointment, ends_at: '2026-01-06T09:00:00Z' })).toEqual([
      'ends_at',
    ]);
    expect(
      issues(AppointmentSchema, { ...appointment, buffer_end_at: '2026-01-06T10:30:00Z' }),
    ).toEqual(['buffer_end_at']);
  });

  it('copies price and times from the procedure and overrides', () => {
    const procedure = { price: 80000, duration_min: 60, buffer_after_min: 10 };
    const snapshot = snapshotAppointment(
      new Date(appointment.starts_at),
      procedure,
      { price: 120000, duration_min: null },
      'UAH',
    );
    procedure.price = 1;
    expect(snapshot).toEqual({
      starts_at: new Date(appointment.starts_at),
      ends_at: new Date(appointment.ends_at),
      buffer_end_at: new Date(appointment.buffer_end_at),
      price: 120000,
      currency: 'UAH',
      duration_min: 60,
      buffer_after_min: 10,
    });
  });
});

describe('manual booking', () => {
  const visit = { employee_id: ID, procedure_id: ID, starts_at: NOW };

  it('takes either a known or a new client', () => {
    expectValid(CreateManualAppointmentSchema, { ...visit, client_id: ID });
    expectValid(CreateManualAppointmentSchema, { ...visit, new_client: { first_name: 'Ira' } });
    const both = { client_id: ID, new_client: { first_name: 'Ira' } };
    expect(issues(CreateManualAppointmentSchema, visit)).toEqual(['client_id']);
    expect(issues(CreateManualAppointmentSchema, { ...visit, ...both })).toEqual(['client_id']);
    expect(issues(UpdateAppointmentSchema, both)).toEqual(['client_id']);
    expectValid(UpdateAppointmentSchema, {});
  });

  it.each(['price', 'ends_at', 'currency'])('does not accept %s', (field) => {
    const sent = { ...visit, client_id: ID, [field]: 1 };
    expect(issues(CreateManualAppointmentSchema, sent)).toEqual(['']);
    expect(issues(UpdateAppointmentSchema, { [field]: 1 })).toEqual(['']);
  });

  it('limits the comment', () => {
    const long = (length: number) => ({ comment: 'x'.repeat(length) });
    expectValid(UpdateAppointmentSchema, long(1000));
    expectValid(UpdateAppointmentSchema, { comment: null });
    expect(issues(UpdateAppointmentSchema, long(1001))).toEqual(['comment']);
  });
});

describe('visit form', () => {
  const form = {
    client_id: '',
    first_name: 'Ira',
    last_name: '',
    phone: '',
    employee_id: ID,
    procedure_id: ID,
    starts_at: NOW,
    comment: '',
  };
  const visit = { employee_id: ID, procedure_id: ID, starts_at: NOW, comment: null };

  it('gives the chosen client or the typed one', () => {
    expect(VisitFormSchema.parse({ ...form, client_id: ID, first_name: '' })).toEqual({
      ...visit,
      client_id: ID,
    });
    expect(VisitFormSchema.parse({ ...form, phone: '+380501234567' })).toEqual({
      ...visit,
      new_client: { first_name: 'Ira', phone: '+380501234567' },
    });
  });

  it('needs a name and a complete or no phone for a new client', () => {
    expect(issues(VisitFormSchema, { ...form, first_name: ' ', phone: '+3805' })).toEqual([
      'first_name',
      'phone',
    ]);
  });

  it('shows all missing fields at once', () => {
    const empty = { ...form, first_name: '', employee_id: '', procedure_id: '', starts_at: '' };
    expect(issues(VisitFormSchema, empty).sort()).toEqual([
      'employee_id',
      'first_name',
      'procedure_id',
      'starts_at',
    ]);
  });
});

describe('visit filters', () => {
  it('take one or several ids and order by date', () => {
    expect(AppointmentQuerySchema.parse({ employee_id: ID, procedure_id: [ID, ID2] })).toEqual({
      employee_id: [ID],
      procedure_id: [ID, ID2],
      sort: 'date-desc',
      page: 1,
      page_size: 20,
    });
  });
  it('refuse unknown values', () => {
    expect(issues(AppointmentQuerySchema, { sort: 'name' })).toEqual(['sort']);
    expect(issues(AppointmentQuerySchema, { scope: 'now' })).toEqual(['scope']);
    expect(issues(AppointmentQuerySchema, { colour: 'red' })).toEqual(['']);
  });
});

describe('dates of the calendar', () => {
  const from = '2026-12-28';
  it('are 1 to 7 days, both ends included', () => {
    expectValid(CalendarQuerySchema, { from, to: from });
    expectValid(CalendarQuerySchema, { from, to: '2027-01-03', employee_id: ID });
    expect(issues(CalendarQuerySchema, { from, to: '2027-01-04' })).toEqual(['to']);
    expect(issues(CalendarQuerySchema, { from, to: '2026-12-27' })).toEqual(['to']);
  });
  it('are real dates of a reasonable year', () => {
    expect(issues(CalendarQuerySchema, { from: '2026-02-31', to: '2026-02-31' })).toContain('from');
    expect(issues(CalendarQuerySchema, { from: '9999-12-31', to: '9999-12-31' })).toContain('to');
    expect(issues(CalendarQuerySchema, { from })).toEqual(['to']);
  });
  it('take one employee', () => {
    expect(issues(CalendarQuerySchema, { from, to: from, employee_id: 'x' })).toEqual([
      'employee_id',
    ]);
  });
});

describe('appointment status', () => {
  const starts_at = new Date('2026-01-06T10:00:00Z');
  const before = new Date('2026-01-05T10:00:00Z');
  const after = new Date('2026-01-06T10:00:00Z');
  const scheduled = { status: 'SCHEDULED' as const, starts_at };

  it('has an outcome only after the start', () => {
    for (const to of ['COMPLETED', 'NO_SHOW'] as const) {
      expect(canTransitionAppointmentStatus(scheduled, to, before)).toBe(false);
      expect(canTransitionAppointmentStatus(scheduled, to, after)).toBe(true);
    }
    expect(canTransitionAppointmentStatus(scheduled, 'CANCELLED', before)).toBe(true);
  });
  it('never leaves a final status', () => {
    for (const status of ['COMPLETED', 'CANCELLED', 'NO_SHOW'] as const) {
      for (const to of ['SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'] as const) {
        expect(canTransitionAppointmentStatus({ status, starts_at }, to, after)).toBe(false);
      }
    }
  });
});
