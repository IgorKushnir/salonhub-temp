import { describe, expect, it } from 'vitest';
import * as root from '../index';
import { checkOtp, checkRefreshToken, otpExpiresAt, userDisplayName } from '../rules/identity';
import * as server from '../server';
import { expectValid, ID, issues, NOW } from '../test/helpers';
import {
  AuthIdentitySchema,
  ChangeContactSchema,
  CreateUserSchema,
  ProviderLoginSchema,
  PublicUserSchema,
  RegisterFormSchema,
  RegisterUserSchema,
  UpdateUserSchema,
  UserSchema,
  VerifyOtpSchema,
} from './identity';

const record = {
  id: ID,
  email: 'a@b.co',
  phone: null,
  first_name: 'Anna',
  last_name: null,
  birthday: null,
  news_subscribed: false,
  avatar: null,
  locale: 'ua',
  is_admin: true,
  created_at: NOW,
  updated_at: NOW,
  password_hash: 'secret',
  password: 'secret',
};

describe('users', () => {
  it('tells only the user whether they are an admin, and lets nobody set it', () => {
    expect(UserSchema.parse(record).is_admin).toBe(true);
    expect(PublicUserSchema.parse(record)).not.toHaveProperty('is_admin');
    const mark = { is_admin: true };
    expect(UpdateUserSchema.safeParse(mark).success).toBe(false);
    const input = {
      first_name: 'Anna',
      last_name: 'Koval',
      phone: '+380501234567',
      email: 'a@b.co',
      password: 'password1',
    };
    expectValid(RegisterUserSchema, input);
    expect(RegisterUserSchema.safeParse({ ...input, ...mark }).success).toBe(false);
    expect(CreateUserSchema.safeParse({ ...input, ...mark }).success).toBe(false);
  });

  it('accepts a valid user and normalizes it', () => {
    const user = CreateUserSchema.parse({ email: 'Anna@B.co', first_name: 'Anna' });
    expect(user).toEqual({
      email: 'anna@b.co',
      first_name: 'Anna',
      news_subscribed: false,
      locale: 'en',
    });
  });

  it('requires a contact and names both fields', () => {
    expect(issues(CreateUserSchema, { first_name: 'Anna' })).toEqual(['email', 'phone']);
  });

  it.each([
    ['phone', { phone: '0501234567' }],
    ['locale', { locale: 'de' }],
    ['password', { password: '12345' }],
  ])('rejects an invalid %s', (path, extra) => {
    expect(issues(CreateUserSchema, { email: 'a@b.co', first_name: 'Anna', ...extra })).toEqual([
      path,
    ]);
  });

  it('never exposes secrets', () => {
    expect(Object.keys(UserSchema.parse(record))).not.toEqual(
      expect.arrayContaining([expect.stringContaining('password')]),
    );
    expect(Object.keys(PublicUserSchema.parse(record)).sort()).toEqual([
      'avatar',
      'first_name',
      'id',
      'last_name',
    ]);
    expect(userDisplayName({ first_name: 'Anna', last_name: null })).toBe('Anna');
    expect(userDisplayName({ first_name: 'Anna', last_name: 'Koval' })).toBe('Anna Koval');
  });

  it('keeps server-only records out of the root entry', () => {
    const names = Object.keys(server);
    expect(names).toContain('UserRecordSchema');
    for (const name of names) expect(root).not.toHaveProperty(name);
  });

  it('updates only profile fields', () => {
    expectValid(UpdateUserSchema, { locale: 'ua' });
    expectValid(UpdateUserSchema, { birthday: null });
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

describe('registration', () => {
  const day = (offset: number) =>
    new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  const input = {
    first_name: 'Anna',
    last_name: 'Koval',
    phone: '+380501234567',
    email: 'Anna@b.co',
    password: 'password1',
  };

  it('accepts valid input, with the news subscription off', () => {
    expect(RegisterUserSchema.parse(input)).toEqual({
      ...input,
      email: 'anna@b.co',
      news_subscribed: false,
      locale: 'en',
    });
    expectValid(RegisterUserSchema, { ...input, birthday: '1990-05-04' });
  });

  it.each([
    ['phone', undefined],
    ['email', undefined],
    ['last_name', undefined],
    ['first_name', ' '],
    ['first_name', 'a'.repeat(81)],
    ['password', '12345'],
    ['birthday', day(2)],
    ['birthday', '1899-12-31'],
  ])('rejects an invalid %s', (field, value) => {
    expect(issues(RegisterUserSchema, { ...input, [field]: value })).toEqual([field]);
  });

  it('rejects a birthday tomorrow', () => {
    expect(issues(RegisterUserSchema, { ...input, birthday: day(1) })).toEqual(['birthday']);
  });

  it('compares the passwords, also when other fields are invalid', () => {
    const form = { ...input, password_confirmation: 'password1' };
    expectValid(RegisterFormSchema, form);
    expect(issues(RegisterFormSchema, { ...form, phone: '+38050123' })).toEqual(['phone']);
    const different = { ...form, password_confirmation: 'other', phone: '' };
    expect(issues(RegisterFormSchema, different).sort()).toEqual([
      'password_confirmation',
      'phone',
    ]);
  });
});

describe('provider sign-in', () => {
  it('accepts only known providers', () => {
    expectValid(ProviderLoginSchema, { provider: 'APPLE', id_token: 't', first_name: 'Anna' });
    expect(issues(ProviderLoginSchema, { provider: 'FACEBOOK', id_token: 't' })).toEqual([
      'provider',
    ]);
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
