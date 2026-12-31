import { Injectable } from '@nestjs/common';
import { type EntityManager, IsNull, Raw } from 'typeorm';
import { User } from '../database/entities';

const equalsEmail = (email: string) =>
  Raw((column) => `lower(${column}) = lower(:email)`, { email });

@Injectable()
export class UserRepository {
  public findById(manager: EntityManager, id: string): Promise<User | null> {
    return manager.findOneBy(User, { id });
  }

  public getById(manager: EntityManager, id: string): Promise<User> {
    return manager.findOneByOrFail(User, { id });
  }

  /** Whatever the letter case. */
  public findByEmail(manager: EntityManager, email: string): Promise<User | null> {
    return manager.findOneBy(User, { email: equalsEmail(email) });
  }

  public lockByEmail(manager: EntityManager, email: string): Promise<User | null> {
    return manager.findOne(User, {
      where: { email: equalsEmail(email) },
      lock: { mode: 'pessimistic_write' },
    });
  }

  public exists(manager: EntityManager, id: string): Promise<boolean> {
    return manager.existsBy(User, { id });
  }

  public isAdmin(manager: EntityManager, id: string): Promise<boolean> {
    return manager.existsBy(User, { id, is_admin: true });
  }

  public existsAdminByEmail(manager: EntityManager, email: string): Promise<boolean> {
    return manager.existsBy(User, { email: equalsEmail(email), is_admin: true });
  }

  /** By name, with the email of the newest invite each of them accepted. */
  public findAdmins(manager: EntityManager): Promise<unknown> {
    return manager.query(`
      SELECT "user"."id", "user"."first_name", "user"."last_name", (
        SELECT "invite"."email" FROM "admin_invites" AS "invite"
        WHERE "invite"."accepted_by" = "user"."id" AND "invite"."status" = 'ACCEPTED'
        ORDER BY "invite"."created_at" DESC LIMIT 1
      ) AS "email"
      FROM "users" AS "user" WHERE "user"."is_admin"
      ORDER BY concat_ws(' ', "user"."first_name", "user"."last_name") COLLATE "uk-x-icu", "user"."id"
    `);
  }

  /** The lock also blocks new rows that would refer to the user. */
  public lockById(manager: EntityManager, id: string): Promise<User | null> {
    return manager.findOne(User, { where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  /** An account that is not deleted. `for_key_share` only keeps it from being deleted. */
  public lockActive(
    manager: EntityManager,
    id: string,
    mode: 'pessimistic_write' | 'for_key_share' = 'pessimistic_write',
  ): Promise<User | null> {
    return manager.findOne(User, { where: { id, deleted_at: IsNull() }, lock: { mode } });
  }

  public lockAdmin(manager: EntityManager, id: string): Promise<User | null> {
    return manager.findOne(User, {
      where: { id, is_admin: true },
      lock: { mode: 'pessimistic_read' },
    });
  }

  public create(manager: EntityManager, values: Partial<User>): Promise<User> {
    return manager.save(manager.create(User, values));
  }

  public async update(manager: EntityManager, id: string, values: Partial<User>): Promise<void> {
    await manager.update(User, id, values);
  }

  /** `false` when the user is not an admin. */
  public async revokeAdmin(manager: EntityManager, id: string): Promise<boolean> {
    const { affected } = await manager.update(User, { id, is_admin: true }, { is_admin: false });
    return Boolean(affected);
  }

  public async remove(manager: EntityManager, id: string): Promise<void> {
    await manager.delete(User, id);
  }
}
