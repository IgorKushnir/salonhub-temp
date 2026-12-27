import { describe, expect, it } from 'vitest';
import { checkOtp, otpRetryAfterSeconds } from './identity';

const now = new Date('2026-01-01T12:00:00Z');
const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);

describe('otpRetryAfterSeconds', () => {
  it('waits a minute after the latest code', () => {
    expect(otpRetryAfterSeconds([], now)).toBe(0);
    expect(otpRetryAfterSeconds([ago(300), ago(20)], now)).toBe(40);
    expect(otpRetryAfterSeconds([ago(60)], now)).toBe(0);
  });

  it('waits until the first of five codes is an hour old', () => {
    const four = [ago(100), ago(200), ago(300), ago(400)];
    expect(otpRetryAfterSeconds(four, now)).toBe(0);
    expect(otpRetryAfterSeconds([...four, ago(600)], now)).toBe(3000);
    expect(otpRetryAfterSeconds([...four, ago(3600)], now)).toBe(0);
  });
});

describe('checkOtp', () => {
  const code = { expires_at: ago(-60), attempts: 0, consumed_at: null };
  it('accepts a right code only while it is valid', () => {
    expect(checkOtp(code, true, now)).toBeNull();
    expect(checkOtp({ ...code, attempts: 4 }, true, now)).toBeNull();
    expect(checkOtp(code, false, now)).toBe('WRONG_CODE');
    expect(checkOtp({ ...code, attempts: 5 }, true, now)).toBe('ATTEMPT_LIMIT');
    expect(checkOtp({ ...code, expires_at: now }, true, now)).toBe('EXPIRED');
    expect(checkOtp({ ...code, consumed_at: now }, true, now)).toBe('CONSUMED');
  });
});
