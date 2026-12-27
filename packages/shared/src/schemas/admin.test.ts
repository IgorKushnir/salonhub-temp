import { describe, expect, it } from 'vitest';
import { ADMIN_INVITE_TTL_HOURS, adminInviteExpiresAt } from '../rules/admin';
import * as root from '../index';
import * as server from '../server';
import { expectValid, ID, issues, NAME, NOW } from '../test/helpers';
import {
  AdminSchema,
  CreateAdminInviteSchema,
  RejectBusinessFormSchema,
  ReviewDecisionSchema,
  SuggestionDecisionSchema,
} from './admin';

describe('admin invites', () => {
  it('normalizes the email and accepts nothing else', () => {
    expect(CreateAdminInviteSchema.parse({ email: ' Anna@B.co ' })).toEqual({ email: 'anna@b.co' });
    expect(issues(CreateAdminInviteSchema, { email: 'anna' })).toEqual(['email']);
    expect(issues(CreateAdminInviteSchema, {})).toEqual(['email']);
    expect(CreateAdminInviteSchema.safeParse({ email: 'a@b.co', is_admin: true }).success).toBe(
      false,
    );
  });

  it('lives 48 hours', () => {
    expect(ADMIN_INVITE_TTL_HOURS).toBe(48);
    expect(adminInviteExpiresAt(new Date(NOW)).toISOString()).toBe('2026-01-07T08:00:00.000Z');
  });

  it('keeps the shape with the hash on the server', () => {
    expect(server).toHaveProperty('AdminInviteRecordSchema');
    expect(root).not.toHaveProperty('AdminInviteRecordSchema');
  });

  it('describes an admin only by names and the email of the invite', () => {
    const user = { id: ID, first_name: 'Anna', last_name: null, email: null };
    expect(AdminSchema.parse({ ...user, phone: '+380501234567', birthday: '1990-05-04' })).toEqual(
      user,
    );
  });
});

describe('decision about a business', () => {
  const seen = { updated_at: NOW };

  it('needs a reason only to reject', () => {
    expectValid(ReviewDecisionSchema, { action: 'APPROVE', ...seen });
    expect(
      ReviewDecisionSchema.parse({ action: 'REJECT', reason: ' No photo ', ...seen }),
    ).toMatchObject({ reason: 'No photo' });
    for (const reason of [undefined, '', '   ', 'a'.repeat(2001)]) {
      expect(issues(ReviewDecisionSchema, { action: 'REJECT', reason, ...seen })).toEqual([
        'reason',
      ]);
      expect(issues(RejectBusinessFormSchema, { reason })).toEqual(['reason']);
    }
  });

  it('needs the version that was seen and takes no admin', () => {
    expect(issues(ReviewDecisionSchema, { action: 'APPROVE' })).toEqual(['updated_at']);
    for (const action of ['HIDE', 'UNHIDE', undefined]) {
      expect(issues(ReviewDecisionSchema, { action, ...seen })).toEqual(['action']);
    }
    const foreign = { action: 'APPROVE', admin_id: ID, ...seen };
    expect(ReviewDecisionSchema.safeParse(foreign).success).toBe(false);
  });
});

describe('answer to a suggestion', () => {
  it('accepts the three answers', () => {
    expectValid(SuggestionDecisionSchema, { action: 'ADD', name: NAME, slug: 'hair' });
    expectValid(SuggestionDecisionSchema, { action: 'USE_EXISTING', target_id: ID });
    expectValid(SuggestionDecisionSchema, { action: 'REJECT', reason: 'Too rare' });
  });

  it.each([
    ['name.en', { action: 'ADD', name: { ...NAME, en: ' ' }, slug: 'hair' }],
    ['name.ua', { action: 'ADD', name: { en: 'Hair' }, slug: 'hair' }],
    ['slug', { action: 'ADD', name: NAME, slug: 'Hair care' }],
    ['target_id', { action: 'USE_EXISTING' }],
    ['reason', { action: 'REJECT', reason: '  ' }],
    ['reason', { action: 'REJECT', reason: 'a'.repeat(501) }],
    ['action', { action: 'IGNORE' }],
  ])('reports %s for %o', (path, input) => {
    expect(issues(SuggestionDecisionSchema, input)).toEqual([path]);
  });
});
