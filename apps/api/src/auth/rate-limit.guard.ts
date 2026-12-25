import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerModuleOptions } from '@nestjs/throttler';
import { tooManyRequests } from '../common/errors';

/** Per IP address and endpoint. */
export const RATE_LIMIT: ThrottlerModuleOptions = [{ ttl: 60_000, limit: 10 }];

@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  protected override throwThrottlingException(): Promise<void> {
    return Promise.reject(tooManyRequests());
  }
}
