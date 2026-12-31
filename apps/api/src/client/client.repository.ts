import { Injectable } from '@nestjs/common';
import type { NewVisitClient } from '@salonhub/shared';
import { type EntityManager, IsNull } from 'typeorm';
import type { PageParams } from '../common/types/query.types';
import { Client } from '../database/entities';
import { clientSearch } from './client-search';

const CLIENT_NAME = `concat_ws(' ', client.first_name, client.last_name)`;
/** Without a collation, letters are ordered by their codes: "Ірина" before "Анна". */
export const CLIENT_NAME_ORDER = `${CLIENT_NAME} COLLATE "uk-x-icu"`;

@Injectable()
export class ClientRepository {
  public getById(manager: EntityManager, id: string): Promise<Client> {
    return manager.findOneByOrFail(Client, { id });
  }

  public findInBusiness(
    manager: EntityManager,
    business_id: string,
    id: string,
  ): Promise<Client | null> {
    return manager.findOneBy(Client, { id, business_id, deleted_at: IsNull() });
  }

  public findByPhone(
    manager: EntityManager,
    business_id: string,
    phone: string,
  ): Promise<Client | null> {
    return manager.findOneBy(Client, { business_id, phone });
  }

  /** Whatever the letter case. */
  public findByEmail(
    manager: EntityManager,
    business_id: string,
    email: string,
  ): Promise<Client | null> {
    return manager
      .createQueryBuilder(Client, 'client')
      .where('client.business_id = :business_id', { business_id })
      .andWhere('lower(client.email) = lower(:email)', { email })
      .getOne();
  }

  /** By name. The text is looked for in the name, the email and the phone. */
  public findPage(
    manager: EntityManager,
    business_id: string,
    { search, page, page_size }: PageParams & { search?: string },
  ): Promise<[Client[], number]> {
    const found = manager
      .createQueryBuilder(Client, 'client')
      .where('client.business_id = :business_id AND client.deleted_at IS NULL', { business_id })
      .orderBy(CLIENT_NAME_ORDER)
      .addOrderBy('client.id')
      .limit(page_size)
      .offset((page - 1) * page_size);
    if (search) {
      const { text, digits } = clientSearch(search);
      const conditions = [
        `${CLIENT_NAME} ILIKE :text`,
        'client.email ILIKE :text',
        ...(digits ? ['client.phone LIKE :digits'] : []),
      ];
      found.andWhere(`(${conditions.join(' OR ')})`, { text, digits });
    }
    return found.getManyAndCount();
  }

  /** The lock blocks new visits of the client. */
  public lockInBusiness(
    manager: EntityManager,
    business_id: string,
    id: string,
  ): Promise<Client | null> {
    return manager.findOne(Client, {
      where: { id, business_id, deleted_at: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
  }

  public lockByUser(
    manager: EntityManager,
    business_id: string,
    user_id: string,
  ): Promise<Client | null> {
    return manager.findOne(Client, {
      where: { business_id, user_id },
      lock: { mode: 'pessimistic_write' },
    });
  }

  /** So that the online bookings of one person are counted one after another. */
  public lockById(manager: EntityManager, id: string): Promise<Client | null> {
    return manager.findOne(Client, {
      where: { id, deleted_at: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
  }

  /** Keeps the client as they are while a visit is saved. */
  public shareInBusiness(
    manager: EntityManager,
    business_id: string,
    id: string,
  ): Promise<Client | null> {
    return manager.findOne(Client, {
      where: { id, business_id, deleted_at: IsNull() },
      lock: { mode: 'pessimistic_read' },
    });
  }

  /** The same for the client of a stored visit, who may be deleted. */
  public shareById(manager: EntityManager, id: string): Promise<Client> {
    return manager.findOneOrFail(Client, { where: { id }, lock: { mode: 'pessimistic_read' } });
  }

  /**
   * The client with this phone, who is created when there is none. A known one does not change.
   * `null` when the client was deleted before the lock: then the phone is free again.
   */
  public async shareOrCreateByPhone(
    manager: EntityManager,
    business_id: string,
    { phone, first_name, last_name }: NewVisitClient & { phone: string },
  ): Promise<Client | null> {
    await manager.query(
      `INSERT INTO clients (business_id, first_name, last_name, phone) VALUES ($1, $2, $3, $4)
       ON CONFLICT (business_id, phone) WHERE phone IS NOT NULL DO NOTHING`,
      [business_id, first_name, last_name ?? null, phone],
    );
    return manager.findOne(Client, {
      where: { business_id, phone },
      lock: { mode: 'pessimistic_read' },
    });
  }

  public create(manager: EntityManager, values: Partial<Client>): Promise<Client> {
    return manager.save(manager.create(Client, values));
  }

  public async update(manager: EntityManager, id: string, values: Partial<Client>): Promise<void> {
    await manager.update(Client, id, values);
  }

  /** `false` when the client was deleted or linked to an account meanwhile. */
  public async linkUser(manager: EntityManager, id: string, user_id: string): Promise<boolean> {
    const { affected } = await manager.update(
      Client,
      { id, user_id: IsNull(), deleted_at: IsNull() },
      { user_id },
    );
    return Boolean(affected);
  }

  public async unlinkUser(manager: EntityManager, user_id: string): Promise<void> {
    await manager.update(Client, { user_id }, { user_id: null });
  }

  public async remove(manager: EntityManager, id: string): Promise<void> {
    await manager.delete(Client, id);
  }
}
