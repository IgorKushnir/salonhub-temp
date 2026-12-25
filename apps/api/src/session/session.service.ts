import { Injectable } from '@nestjs/common';
import { checkRefreshToken, sessionExpiresAt, type TokenPair, UuidSchema } from '@salonhub/shared';
import { DataSource, type EntityManager, IsNull, MoreThan } from 'typeorm';
import { type Auth, TokenService } from '../auth/token.service';
import { createToken, hashToken, tokenMatches } from '../common/crypto/hash';
import { unauthorized } from '../common/errors';
import { Session } from '../database/entities';

const MAX_DEVICE_LENGTH = 255;

/**
 * A refresh token is `<session id>.<random>`. Only the hash of the current random part is stored,
 * so the id is what lets an already-rotated token be recognized and its session closed.
 */
@Injectable()
export class SessionService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly tokens: TokenService,
  ) {}

  async start(manager: EntityManager, user_id: string, device?: string): Promise<TokenPair> {
    const secret = createToken();
    const session = await manager.save(
      manager.create(Session, {
        user_id,
        refresh_token_hash: hashToken(secret),
        device: device?.trim().slice(0, MAX_DEVICE_LENGTH) || null,
        expires_at: sessionExpiresAt(new Date()),
      }),
    );
    return this.pair(session, secret);
  }

  /** Trades a refresh token for a new pair; a reused token closes the session. */
  async refresh(refresh_token: string): Promise<TokenPair> {
    const [id, secret = ''] = refresh_token.split('.');
    if (!UuidSchema.safeParse(id).success) throw unauthorized();
    // The rejection is returned, not thrown: throwing would roll the revocation back.
    const pair = await this.dataSource.transaction(async (manager) => {
      const session = await manager.findOne(Session, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!session) return null;
      const now = new Date();
      const matches = tokenMatches(session.refresh_token_hash, secret);
      const decision = checkRefreshToken(session, matches, now);
      if (decision === 'REVOKE_SESSION') {
        await manager.update(Session, { id, revoked_at: IsNull() }, { revoked_at: now });
      }
      if (decision !== 'ROTATE') return null;
      const next = createToken();
      await manager.update(Session, id!, { refresh_token_hash: hashToken(next) });
      return this.pair(session, next);
    });
    if (!pair) throw unauthorized();
    return pair;
  }

  async revoke(id: string): Promise<void> {
    await this.dataSource.manager.update(
      Session,
      { id, revoked_at: IsNull() },
      { revoked_at: new Date() },
    );
  }

  isLive({ user_id, session_id }: Auth): Promise<boolean> {
    return this.dataSource.manager.existsBy(Session, {
      id: session_id,
      user_id,
      revoked_at: IsNull(),
      expires_at: MoreThan(new Date()),
      user: { deleted_at: IsNull() },
    });
  }

  private async pair(session: Session, secret: string): Promise<TokenPair> {
    return {
      access_token: await this.tokens.sign({ user_id: session.user_id, session_id: session.id }),
      refresh_token: `${session.id}.${secret}`,
      expires_at: session.expires_at.toISOString(),
    };
  }
}
