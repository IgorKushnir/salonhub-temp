import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { Auth } from '../auth/types/auth.types';
import { forbidden } from '../common/errors';
import { UserRepository } from '../user/user.repository';

/**
 * Use after `AuthGuard`. The right is read on every request and is not in the access token, so a
 * removed admin loses it at once.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly dataSource: DataSource,
    private readonly userRepository: UserRepository,
  ) {}

  public async canActivate(context: ExecutionContext): Promise<boolean> {
    const { auth } = context.switchToHttp().getRequest<{ auth?: Auth }>();
    if (!auth) throw new Error('AdminGuard needs AuthGuard before it');
    if (!(await this.userRepository.isAdmin(this.dataSource.manager, auth.user_id))) {
      throw forbidden('Only admins can do this');
    }
    return true;
  }
}
