import { Injectable } from '@nestjs/common';
import { checkRefreshToken, sessionExpiresAt, type TokenPair, UuidSchema } from '@salonhub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { TokenService } from '../auth/token.service';
import type { Auth } from '../auth/types/auth.types';
import { createToken, hashToken, tokenMatches } from '../common/crypto/hash';
import { unauthorized } from '../common/errors';
import { Session } from '../database/entities';
import { SessionRepository } from './session.repository';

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
    private readonly sessionRepository: SessionRepository,
  ) {}

  public async start(manager: EntityManager, user_id: string, device?: string): Promise<TokenPair> {
    const secret = createToken();
    const session = await this.sessionRepository.create(manager, {
      user_id,
      refresh_token_hash: hashToken(secret),
      device: device?.trim().slice(0, MAX_DEVICE_LENGTH) || null,
      expires_at: sessionExpiresAt(new Date()),
    });
    return this.pair(session, secret);
  }

  /** Trades a refresh token for a new pair; a reused token closes the session. */
  public async refresh(refresh_token: string): Promise<TokenPair> {
    const [id, secret = ''] = refresh_token.split('.');
    if (!UuidSchema.safeParse(id).success) throw unauthorized();
    // The rejection is returned, not thrown: throwing would roll the revocation back.
    const pair = await this.dataSource.transaction(async (manager) => {
      const session = await this.sessionRepository.lockById(manager, id!);
      if (!session) return null;
      const now = new Date();
      const matches = tokenMatches(session.refresh_token_hash, secret);
      const decision = checkRefreshToken(session, matches, now);
      if (decision === 'REVOKE_SESSION') {
        await this.sessionRepository.revoke(manager, session.id, now);
      }
      if (decision !== 'ROTATE') return null;
      const next = createToken();
      await this.sessionRepository.rotate(manager, session.id, hashToken(next));
      return this.pair(session, next);
    });
    if (!pair) throw unauthorized();
    return pair;
  }

  public async revoke(id: string): Promise<void> {
    await this.sessionRepository.revoke(this.dataSource.manager, id, new Date());
  }

  public isLive({ user_id, session_id }: Auth): Promise<boolean> {
    return this.sessionRepository.isLive(
      this.dataSource.manager,
      { id: session_id, user_id },
      new Date(),
    );
  }

  private async pair(session: Session, secret: string): Promise<TokenPair> {
    return {
      access_token: await this.tokens.sign({ user_id: session.user_id, session_id: session.id }),
      refresh_token: `${session.id}.${secret}`,
      expires_at: session.expires_at.toISOString(),
    };
  }
}
