import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ACCESS_TOKEN_TTL_MINUTES, UuidSchema } from '@salonhub/shared';
import { jwtVerify, SignJWT } from 'jose';

const MIN_SECRET_LENGTH = 32;
const ALGORITHM = 'HS256';

/** Who sent a request, and with which session. */
export interface Auth {
  user_id: string;
  session_id: string;
}

/** Signs and reads access tokens. A valid token alone is not enough: see `AuthGuard`. */
@Injectable()
export class TokenService {
  private readonly key: Uint8Array;

  constructor(config: ConfigService) {
    const secret = config.get<string>('JWT_SECRET') ?? '';
    if (secret.length < MIN_SECRET_LENGTH) {
      throw new Error(
        `JWT_SECRET must have at least ${MIN_SECRET_LENGTH} characters (see .env.example)`,
      );
    }
    this.key = new TextEncoder().encode(secret);
  }

  sign({ user_id, session_id }: Auth, now = new Date()): Promise<string> {
    const issued_at = Math.floor(now.getTime() / 1000);
    return new SignJWT({ sid: session_id })
      .setProtectedHeader({ alg: ALGORITHM })
      .setSubject(user_id)
      .setIssuedAt(issued_at)
      .setExpirationTime(issued_at + ACCESS_TOKEN_TTL_MINUTES * 60)
      .sign(this.key);
  }

  async verify(token: string): Promise<Auth | null> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        algorithms: [ALGORITHM],
        requiredClaims: ['sub', 'sid', 'exp'],
      });
      return {
        user_id: UuidSchema.parse(payload.sub),
        session_id: UuidSchema.parse(payload.sid),
      };
    } catch {
      return null;
    }
  }
}
