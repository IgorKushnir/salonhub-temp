import { Logger } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { createSmsSender } from './sms-sender';

describe('SMS_SENDER', () => {
  it.each([undefined, ''])('is off without a value: %s', async (name) => {
    const sender = createSmsSender(name, 'production');
    expect(sender.enabled).toBe(false);
    await expect(sender.send('+380501234567', 'x')).rejects.toThrow();
  });

  it('writes messages to the log in development', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockReturnValue();
    const sender = createSmsSender('log', 'development');
    expect(sender.enabled).toBe(true);
    await sender.send('+380501234567', '012345 is your code');
    expect(log).toHaveBeenCalledWith('+380501234567: 012345 is your code');
    log.mockRestore();
  });

  it('stops the start with the log in production and with an unknown value', () => {
    expect(() => createSmsSender('log', 'production')).toThrow(/cannot be used in production/);
    expect(() => createSmsSender('twilio', 'development')).toThrow(/Unknown SMS_SENDER "twilio"/);
  });
});
