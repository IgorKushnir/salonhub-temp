import { Injectable } from '@nestjs/common';
import { userDisplayName } from '@salonhub/shared';
import { DataSource, type EntityManager, IsNull } from 'typeorm';
import { notFound } from '../common/errors';
import { Appointment, Client, type User } from '../database/entities';

/** Limit of `ClientSchema.name`; the two names of a user may be longer together. */
const MAX_CLIENT_NAME = 120;
export const DELETED_CLIENT_NAME = 'Deleted client';

@Injectable()
export class ClientService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * The client record for an online booking: the one linked to the user, otherwise an unlinked
   * one with the same phone or email (which gets linked), otherwise a new one.
   */
  async findOrCreateForUser(
    manager: EntityManager,
    business_id: string,
    user: User,
  ): Promise<Client> {
    const linked = await manager.findOneBy(Client, { business_id, user_id: user.id });
    if (linked) return linked;

    const byPhone =
      user.phone && (await manager.findOneBy(Client, { business_id, phone: user.phone }));
    const byEmail =
      user.email &&
      (await manager
        .createQueryBuilder(Client, 'client')
        .where('client.business_id = :business_id', { business_id })
        .andWhere('lower(client.email) = lower(:email)', { email: user.email })
        .getOne());
    for (const match of [byPhone, byEmail]) {
      if (match && !match.user_id) {
        await manager.update(Client, { id: match.id, user_id: IsNull() }, { user_id: user.id });
        return { ...match, user_id: user.id };
      }
    }
    // A contact already used by somebody else's record stays there: it is unique per business.
    return manager.save(
      manager.create(Client, {
        business_id,
        user_id: user.id,
        name: userDisplayName(user).slice(0, MAX_CLIENT_NAME),
        phone: byPhone ? null : user.phone,
        email: byEmail ? null : user.email,
      }),
    );
  }

  /** Deletes a client, or anonymizes the record when appointments still need it. */
  remove(id: string): Promise<'deleted' | 'anonymized'> {
    return this.dataSource.transaction(async (manager) => {
      const client = await manager.findOne(Client, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!client) throw notFound('Client');
      if (await manager.existsBy(Appointment, { client_id: id })) {
        await manager.update(Client, id, {
          name: DELETED_CLIENT_NAME,
          phone: null,
          email: null,
          notes: null,
          user_id: null,
        });
        return 'anonymized';
      }
      await manager.delete(Client, id);
      return 'deleted';
    });
  }
}
