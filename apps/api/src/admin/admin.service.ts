import { Injectable } from '@nestjs/common';
import { type Admin, AdminSchema } from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { conflict, notFound } from '../common/errors';
import { User } from '../database/entities';
import { revokeInvitesOf } from './admin-invites';

@Injectable()
export class AdminService {
  constructor(private readonly dataSource: DataSource) {}

  /** By name, with the email of the newest invite each of them accepted. */
  async list(): Promise<Admin[]> {
    const rows: unknown = await this.dataSource.query(`
      SELECT "user"."id", "user"."first_name", "user"."last_name", (
        SELECT "invite"."email" FROM "admin_invites" AS "invite"
        WHERE "invite"."accepted_by" = "user"."id" AND "invite"."status" = 'ACCEPTED'
        ORDER BY "invite"."created_at" DESC LIMIT 1
      ) AS "email"
      FROM "users" AS "user" WHERE "user"."is_admin"
      ORDER BY concat_ws(' ', "user"."first_name", "user"."last_name") COLLATE "uk-x-icu", "user"."id"
    `);
    return AdminSchema.array().parse(rows);
  }

  /** Takes the right away. The account and its decisions stay. */
  async remove(admin_id: string, id: string): Promise<void> {
    if (admin_id === id) throw conflict('OWN_RECORD', 'You cannot remove yourself');
    await this.dataSource.transaction(async (manager) => {
      const { affected } = await manager.update(User, { id, is_admin: true }, { is_admin: false });
      if (!affected) throw notFound('Admin');
      await revokeInvitesOf(manager, id);
    });
  }
}
