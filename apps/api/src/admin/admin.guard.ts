import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { Auth } from '../auth/token.service';
import { forbidden } from '../common/errors';
import { User } from '../database/entities';

/**
 * Use after `AuthGuard`. The right is read on every request and is not in the access token, so a
 * removed admin loses it at once.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly dataSource: DataSource) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { auth } = context.switchToHttp().getRequest<{ auth?: Auth }>();
    if (!auth) throw new Error('AdminGuard needs AuthGuard before it');
    const admin = { id: auth.user_id, is_admin: true };
    if (!(await this.dataSource.manager.existsBy(User, admin))) {
      throw forbidden('Only admins can do this');
    }
    return true;
  }
}
