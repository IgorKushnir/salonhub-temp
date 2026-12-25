import type { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { TokenService } from './token.service';

const service = (JWT_SECRET?: string) =>
  new TokenService({ get: () => JWT_SECRET } as unknown as ConfigService);

describe('TokenService', () => {
  it('refuses to start without a strong secret', () => {
    for (const secret of [undefined, '', 'a'.repeat(31)]) {
      expect(() => service(secret)).toThrow(/JWT_SECRET/);
    }
  });

  it('reads only its own tokens', async () => {
    const auth = { user_id: randomUUID(), session_id: randomUUID() };
    const token = await service('a'.repeat(32)).sign(auth);
    await expect(service('a'.repeat(32)).verify(token)).resolves.toEqual(auth);
    await expect(service('b'.repeat(32)).verify(token)).resolves.toBeNull();
  });
});
