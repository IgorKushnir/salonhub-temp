import { describe, expect, it } from 'vitest';
import { canTransitionAppointmentStatus, snapshotAppointment } from '../rules/appointment';
import { expectValid, ID, issues, NOW } from '../test/helpers';
import { AppointmentSchema, ClientAppointmentSchema } from './appointment';
import { ClientSchema, ClientSelfSchema, CreateClientSchema } from './client';

describe('clients', () => {
  it('requires a name', () => {
    expect(issues(CreateClientSchema, { business_id: ID })).toEqual(['name']);
  });
  it('keeps notes out of the client view', () => {
    const client = {
      id: ID,
      business_id: ID,
      user_id: null,
      name: 'Ira',
      phone: null,
      email: null,
      notes: 'VIP',
      created_at: NOW,
    };
    expect(ClientSchema.parse(client).notes).toBe('VIP');
    expect(ClientSelfSchema.parse(client)).not.toHaveProperty('notes');
    expect(ClientAppointmentSchema.shape).not.toHaveProperty('notes');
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
