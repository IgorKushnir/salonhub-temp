import { describe, expect, it } from 'vitest';
import { effectiveProcedure } from '../rules/procedure';
import { expectValid, ID, ID2, issues, NAME } from '../test/helpers';
import {
  CreateProcedureSchema,
  ProcedureFormSchema,
  ProcedureSchema,
  StaffProcedureSchema,
  UpdateProcedureSchema,
} from './procedure';

const shortest = {
  name: 'Japanese manicure',
  group_id: ID,
  duration_min: 60,
  price_type: 'FIXED',
  price: 80000,
};
const procedure = { ...shortest, buffer_after_min: 10 };

describe('procedures', () => {
  it('fills the defaults and never takes a status or a business when created', () => {
    expect(CreateProcedureSchema.parse(shortest)).toEqual({
      ...shortest,
      buffer_after_min: 0,
      online_booking: true,
    });
    expect(CreateProcedureSchema.safeParse({ ...procedure, status: 'ACTIVE' }).success).toBe(false);
    expect(CreateProcedureSchema.safeParse({ ...procedure, business_id: ID }).success).toBe(false);
  });

  it.each([
    ['duration_min', { duration_min: 0 }],
    ['duration_min', { duration_min: 1441 }],
    ['buffer_after_min', { buffer_after_min: -1 }],
    ['price', { price_type: 'FREE', price: 50000 }],
    ['price', { price: undefined }],
    ['price', { price_type: 'FROM', price: 0 }],
    ['price', { price: 0.5 }],
    ['name', { name: '   ' }],
    ['name', { name: 'a'.repeat(121) }],
    ['name', { name: undefined }],
    ['group_id', { group_id: undefined }],
    ['group_id', { suggestion_id: ID }],
    ['employee_ids.1', { employee_ids: [ID, ID] }],
  ])('rejects an invalid %s: %o', (path, extra) => {
    expect(issues(CreateProcedureSchema, { ...procedure, ...extra })).toEqual([path]);
  });

  it('accepts a suggestion instead of the group', () => {
    const waiting = { ...procedure, group_id: undefined, suggestion_id: ID };
    expect(issues(CreateProcedureSchema, waiting)).toEqual([]);
    expect(issues(UpdateProcedureSchema, { suggestion_id: ID })).toEqual([]);
    expect(issues(UpdateProcedureSchema, { suggestion_id: ID, group_id: ID })).toEqual([
      'group_id',
    ]);
    expect(issues(UpdateProcedureSchema, { suggestion_id: null })).toEqual(['suggestion_id']);
  });

  it('accepts a free procedure without a price', () => {
    expect(
      issues(CreateProcedureSchema, { ...procedure, price_type: 'FREE', price: undefined }),
    ).toEqual([]);
  });

  it('applies the price rules to edits and keeps immutable fields', () => {
    expect(UpdateProcedureSchema.parse({ duration_min: 30 })).toEqual({ duration_min: 30 });
    expect(issues(UpdateProcedureSchema, { price: 100 })).toEqual(['price_type']);
    expect(issues(UpdateProcedureSchema, { price_type: 'FIXED' })).toEqual(['price']);
    expect(issues(UpdateProcedureSchema, { price_type: 'FREE', price: null })).toEqual([]);
    expect(issues(UpdateProcedureSchema, { status: 'PENDING' })).toEqual(['status']);
    expect(UpdateProcedureSchema.safeParse({ business_id: ID }).success).toBe(false);
  });

  it('reports the category, the group and the employees to the staff', () => {
    const stored = { ...procedure, id: ID, business_id: ID2, online_booking: true };
    expectValid(ProcedureSchema, { ...stored, status: 'INACTIVE' });
    const node = { id: ID, name: NAME };
    const staff = {
      ...stored,
      status: 'ACTIVE',
      category: node,
      group: node,
      employee_ids: [ID],
      suggestion: null,
    };
    const suggestion = { id: ID, kind: 'GROUP', name: 'Laser', status: 'PENDING', reason: null };
    expectValid(StaffProcedureSchema, { ...staff, suggestion });
    expectValid(StaffProcedureSchema, staff);
    expect(issues(StaffProcedureSchema, { ...staff, price: null })).toEqual(['price']);
  });

  it('applies employee overrides', () => {
    const base = { price: 80000, duration_min: 60 };
    expect(effectiveProcedure(base, { price: 120000, duration_min: null })).toEqual({
      price: 120000,
      duration_min: 60,
    });
    expect(effectiveProcedure(base)).toEqual(base);
  });
});

describe('procedure form', () => {
  const sent = { ...procedure, online_booking: true, status: 'ACTIVE', employee_ids: [] };
  const form = { ...sent, category_id: ID2, suggestion_id: '' };

  it.each([
    [0.29, 29],
    [1000.1, 100010],
    [1000.5, 100050],
  ])('sends %d as %d minor units, without the category', (price, minor) => {
    expect(ProcedureFormSchema.parse({ ...form, price })).toEqual({ ...sent, price: minor });
  });

  it('drops a price typed before the procedure became free', () => {
    expect(ProcedureFormSchema.parse({ ...form, price_type: 'FREE', price: 800 }).price).toBeNull();
  });

  it.each([
    ['category_id', { category_id: '' }],
    ['group_id', { group_id: '' }],
    ['duration_min', { duration_min: null }],
    ['duration_min', { duration_min: 1441 }],
    ['price', { price: 0 }],
    ['price', { price: null }],
    ['price', { price: 30_000_000 }],
    ['name', { name: ' ' }],
  ])('reports %s for %o', (path, extra) => {
    expect(issues(ProcedureFormSchema, { ...form, ...extra })).toEqual([path]);
  });

  it('sends a chosen suggestion instead of the group', () => {
    const { group_id, ...rest } = sent;
    expect(group_id).toBe(ID);
    expect(
      ProcedureFormSchema.parse({ ...form, group_id: '', suggestion_id: ID2, price: 800 }),
    ).toEqual({
      ...rest,
      suggestion_id: ID2,
    });
  });

  it('reports a missing price together with the other fields', () => {
    expect(issues(ProcedureFormSchema, { ...form, name: '', price: null })).toEqual([
      'name',
      'price',
    ]);
  });
});
