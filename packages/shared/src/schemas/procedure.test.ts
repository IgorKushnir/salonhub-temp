import { describe, expect, it } from 'vitest';
import {
  canTransitionProcedureStatus,
  effectiveProcedure,
  procedureName,
} from '../rules/procedure';
import { ID, ID2, issues, NAME } from '../test/helpers';
import { CreateProcedureSchema, UpdateProcedureSchema } from './procedure';

const procedure = {
  business_id: ID,
  template_id: ID2,
  group_id: ID,
  duration_min: 60,
  buffer_after_min: 10,
  price_type: 'FIXED',
  price: 80000,
};
const custom = { ...procedure, template_id: undefined, custom_name: 'Anna special' };

describe('procedures', () => {
  it('is active from a template and pending when custom', () => {
    expect(CreateProcedureSchema.parse(procedure).status).toBe('ACTIVE');
    expect(CreateProcedureSchema.parse(custom).status).toBe('PENDING');
    expect(CreateProcedureSchema.safeParse({ ...custom, status: 'ACTIVE' }).success).toBe(false);
  });

  it.each([
    ['duration_min', { duration_min: 0 }],
    ['buffer_after_min', { buffer_after_min: -1 }],
    ['price', { price_type: 'FREE', price: 50000 }],
    ['price', { price: undefined }],
    ['price', { price_type: 'FROM', price: 0 }],
    ['custom_name', { template_id: undefined }],
  ])('rejects an invalid %s: %o', (path, extra) => {
    expect(issues(CreateProcedureSchema, { ...procedure, ...extra })).toEqual([path]);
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
    expect(UpdateProcedureSchema.safeParse({ template_id: ID }).success).toBe(false);
  });

  it('lets only an admin approve a pending procedure', () => {
    expect(canTransitionProcedureStatus('PENDING', 'ACTIVE', 'BUSINESS')).toBe(false);
    expect(canTransitionProcedureStatus('PENDING', 'ACTIVE', 'ADMIN')).toBe(true);
    expect(canTransitionProcedureStatus('ACTIVE', 'INACTIVE', 'BUSINESS')).toBe(true);
    expect(canTransitionProcedureStatus('INACTIVE', 'ACTIVE', 'BUSINESS')).toBe(true);
  });

  it('prefers the custom name over the translated template name', () => {
    expect(procedureName({ custom_name: null }, { name: NAME }, 'ua')).toBe('Волосся');
    expect(procedureName({ custom_name: 'Mine' }, { name: NAME }, 'ua')).toBe('Mine');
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
