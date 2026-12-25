import { describe, expect, it } from 'vitest';
import * as root from '../index';
import { checkOtp, checkRefreshToken, otpExpiresAt } from '../rules/identity';
import * as server from '../server';
import { expectValid, ID, issues, NOW } from '../test/helpers';
import {
  AuthIdentitySchema,
  ChangeContactSchema,
  CreateUserSchema,
  PublicUserSchema,
  UpdateUserSchema,
  UserSchema,
  VerifyOtpSchema,
} from './identity';

const record = {
  id: ID,
  email: 'a@b.co',
  phone: null,
  name: 'Anna',
  avatar: null,
  locale: 'ua',
  created_at: NOW,
  updated_at: NOW,
  password_hash: 'secret',
  password: 'secret',
};

describe('users', () => {
  it('accepts a valid user and normalizes it', () => {
    const user = CreateUserSchema.parse({ email: 'Anna@B.co', name: 'Anna' });
    expect(user).toEqual({ email: 'anna@b.co', name: 'Anna', locale: 'en' });
  });

  it('requires a contact and names both fields', () => {
    expect(issues(CreateUserSchema, { name: 'Anna' })).toEqual(['email', 'phone']);
  });

  it.each([
    ['phone', { phone: '0501234567' }],
    ['locale', { locale: 'de' }],
    ['password', { password: '12345' }],
  ])('rejects an invalid %s', (path, extra) => {
    expect(issues(CreateUserSchema, { email: 'a@b.co', name: 'Anna', ...extra })).toEqual([path]);
  });

  it('never exposes secrets', () => {
    expect(Object.keys(UserSchema.parse(record))).not.toEqual(
      expect.arrayContaining([expect.stringContaining('password')]),
    );
    expect(Object.keys(PublicUserSchema.parse(record)).sort()).toEqual(['avatar', 'id', 'name']);
  });

  it('keeps server-only records out of the root entry', () => {
    const names = Object.keys(server);
    expect(names).toContain('UserRecordSchema');
    for (const name of names) expect(root).not.toHaveProperty(name);
  });

  it('updates only profile fields', () => {
    expectValid(UpdateUserSchema, { locale: 'ua' });
    expect(UpdateUserSchema.parse({})).toEqual({});
    for (const field of ['id', 'created_at', 'password_hash', 'email', 'phone']) {
      expect(UpdateUserSchema.safeParse({ [field]: ID }).success, field).toBe(false);
    }
  });

  it('changes a contact only with a code', () => {
    expectValid(ChangeContactSchema, { destination: '+380501234567', code: '123456' });
    expect(issues(ChangeContactSchema, { destination: 'new@b.co' })).toEqual(['code']);
  });

  it('rejects an unknown provider', () => {
    const identity = {
      id: ID,
      user_id: ID,
      provider_subject: 'g-123',
      email: null,
      created_at: NOW,
    };
    expectValid(AuthIdentitySchema, { ...identity, provider: 'GOOGLE' });
    expect(issues(AuthIdentitySchema, { ...identity, provider: 'FACEBOOK' })).toEqual(['provider']);
  });
});

describe('one-time codes', () => {
  const issued = new Date(NOW);
  const otp = { expires_at: otpExpiresAt(issued), attempts: 0, consumed_at: null };
  const at = (minutes: number) => new Date(issued.getTime() + minutes * 60_000);

  it('must be 6 digits', () => {
    const input = { destination: 'a@b.co', purpose: 'LOGIN' };
    expectValid(VerifyOtpSchema, { ...input, code: '012345' });
    expect(issues(VerifyOtpSchema, { ...input, code: '12345' })).toEqual(['code']);
  });

  it('accepts the right code before expiry', () => {
    expect(checkOtp(otp, true, at(9))).toBeNull();
    expect(checkOtp(otp, false, at(9))).toBe('WRONG_CODE');
  });

  it('rejects expired, exhausted and used codes', () => {
    expect(checkOtp(otp, true, at(10))).toBe('EXPIRED');
    expect(checkOtp({ ...otp, attempts: 4 }, true, at(1))).toBeNull();
    expect(checkOtp({ ...otp, attempts: 5 }, true, at(1))).toBe('ATTEMPT_LIMIT');
    expect(checkOtp({ ...otp, consumed_at: at(1) }, true, at(2))).toBe('CONSUMED');
  });
});

describe('refresh tokens', () => {
  const session = { expires_at: new Date('2026-02-01T00:00:00Z'), revoked_at: null };
  const now = new Date(NOW);

  it('rotates the current token', () => {
    expect(checkRefreshToken(session, true, now)).toBe('ROTATE');
  });
  it('revokes the session on a rotated token or a revoked session', () => {
    expect(checkRefreshToken(session, false, now)).toBe('REVOKE_SESSION');
    expect(checkRefreshToken({ ...session, revoked_at: now }, true, now)).toBe('REVOKE_SESSION');
  });
  it('rejects an expired session', () => {
    expect(checkRefreshToken(session, true, session.expires_at)).toBe('REJECT');
  });
});
