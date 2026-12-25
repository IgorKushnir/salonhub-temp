import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { unauthorized } from '../common/errors';
import { SessionService } from '../session/session.service';
import { type Auth, TokenService } from './token.service';

interface AuthorizedRequest {
  headers: { authorization?: string };
  auth?: Auth;
}

/**
 * Requires a Bearer access token of a live session. The session is read on every request, so
 * logout and account deletion work at once and not when the token expires.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly tokens: TokenService,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthorizedRequest>();
    const token = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '')?.[1];
    const auth = token ? await this.tokens.verify(token) : null;
    if (!auth || !(await this.sessions.isLive(auth))) throw unauthorized();
    request.auth = auth;
    return true;
  }
}

/** The `Auth` of a request that passed `AuthGuard`. */
export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext): Auth => {
  const { auth } = context.switchToHttp().getRequest<AuthorizedRequest>();
  if (!auth) throw new Error('@CurrentUser() needs @UseGuards(AuthGuard)');
  return auth;
});
