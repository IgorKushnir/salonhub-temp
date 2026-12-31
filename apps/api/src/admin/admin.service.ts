import { Injectable } from '@nestjs/common';
import { type Admin, AdminSchema } from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { conflict, notFound } from '../common/errors';
import { UserRepository } from '../user/user.repository';
import { AdminInviteRepository } from './admin-invite.repository';

@Injectable()
export class AdminService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly userRepository: UserRepository,
    private readonly adminInviteRepository: AdminInviteRepository,
  ) {}

  /** By name, with the email of the newest invite each of them accepted. */
  public async list(): Promise<Admin[]> {
    const rows = await this.userRepository.findAdmins(this.dataSource.manager);
    return AdminSchema.array().parse(rows);
  }

  /** Takes the right away. The account and its decisions stay. */
  public async remove(admin_id: string, id: string): Promise<void> {
    if (admin_id === id) throw conflict('OWN_RECORD', 'You cannot remove yourself');
    await this.dataSource.transaction(async (manager) => {
      if (!(await this.userRepository.revokeAdmin(manager, id))) throw notFound('Admin');
      await this.adminInviteRepository.revokeByCreator(manager, id);
    });
  }
}
