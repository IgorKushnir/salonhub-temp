import { describe, expect, it } from 'vitest';
import { issues } from '../test/helpers';
import { LoginSchema } from './login';

describe('LoginSchema', () => {
  it('normalizes the email', () => {
    const input = { email: 'Anna@B.co', password: 'password1' };
    expect(LoginSchema.parse(input)).toEqual({ ...input, email: 'anna@b.co' });
  });
  it('names every invalid field', () => {
    expect(issues(LoginSchema, { email: 'nope', password: '' })).toEqual(['email', 'password']);
  });
});
