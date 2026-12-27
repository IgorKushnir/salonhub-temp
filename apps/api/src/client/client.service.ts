import { Injectable } from '@nestjs/common';
import {
  type Client as ClientView,
  type ClientDetails,
  ClientDetailsSchema,
  type ClientListItem,
  ClientListItemSchema,
  ClientSchema,
  type Paginated,
} from '@salonhub/shared';
import { DataSource, type EntityManager, IsNull, MoreThan } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import { conflict, notFound } from '../common/errors';
import { Appointment, Client, Notification, type User } from '../database/entities';
import { violatedUnique } from '../database/unique-violation';
import { assertCanManage } from '../employee/permissions';
import { NotificationService } from '../notification/notification.service';
import { refuseConflicts } from '../schedule/conflicts';
import { clientSearch } from './client-search';
import type { ClientQueryDto, CreateClientDto, UpdateClientDto } from './dto/client.dto';

const CLIENT_NAME = `concat_ws(' ', client.first_name, client.last_name)`;
/** Without a collation, letters are ordered by their codes: "Ірина" before "Анна". */
export const CLIENT_NAME_ORDER = `${CLIENT_NAME} COLLATE "uk-x-icu"`;
/** The stored name of an anonymized client. The web app shows a translated text instead. */
export const DELETED_CLIENT_NAME = 'Deleted client';

@Injectable()
export class ClientService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
    private readonly notifications: NotificationService,
  ) {}

  /** Clients by name, each with their latest visit that is not cancelled. */
  async list(
    user_id: string,
    business_id: string,
    { search, page, page_size }: ClientQueryDto,
  ): Promise<Paginated<ClientListItem>> {
    assertCanManage(await this.access.actor(user_id, business_id));
    const { manager } = this.dataSource;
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
    const [clients, total] = await found.getManyAndCount();

    const visits = (await manager.query(
      `SELECT DISTINCT ON (client_id) client_id, starts_at, ends_at FROM appointments
       WHERE client_id = ANY($1) AND status <> 'CANCELLED'
       ORDER BY client_id, starts_at DESC`,
      [clients.map(({ id }) => id)],
    )) as { client_id: string; starts_at: Date; ends_at: Date }[];
    const latest = new Map(visits.map((visit) => [visit.client_id, visit]));
    const items = clients.map((client) => {
      const visit = latest.get(client.id);
      return ClientListItemSchema.parse({
        ...toView(client),
        last_visit: visit
          ? { starts_at: visit.starts_at.toISOString(), ends_at: visit.ends_at.toISOString() }
          : null,
      });
    });
    return { items, total, page, page_size };
  }

  async get(
    user_id: string,
    business_id: string,
    id: string,
    now = new Date(),
  ): Promise<ClientDetails> {
    assertCanManage(await this.access.actor(user_id, business_id));
    const { manager } = this.dataSource;
    const client = await manager.findOneBy(Client, { id, business_id, deleted_at: IsNull() });
    if (!client) throw notFound('Client');
    const [visits] = (await manager.query(
      `SELECT
         (count(*) FILTER (WHERE status = 'SCHEDULED' AND starts_at > $2))::int AS upcoming,
         (count(*) FILTER (WHERE status = 'COMPLETED'))::int AS completed,
         (count(*) FILTER (WHERE status = 'CANCELLED'))::int AS cancelled,
         (count(*) FILTER (WHERE status = 'NO_SHOW'))::int AS no_show,
         count(*)::int AS total
       FROM appointments WHERE client_id = $1`,
      [id, now],
    )) as ClientDetails['visits'][];
    return ClientDetailsSchema.parse({ ...toView(client), visits });
  }

  create(user_id: string, business_id: string, dto: CreateClientDto): Promise<ClientView> {
    return this.saving(business_id, dto, async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      const { id } = await manager.save(manager.create(Client, { ...dto, business_id }));
      return toView(await manager.findOneByOrFail(Client, { id }));
    });
  }

  /** Saves only the given fields. The account of the person, if any, does not change. */
  update(
    user_id: string,
    business_id: string,
    id: string,
    dto: UpdateClientDto,
    now = new Date(),
  ): Promise<ClientView> {
    return this.saving(business_id, dto, async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      const before = await this.lock(manager, business_id, id);
      if (Object.keys(dto).length) await manager.update(Client, id, dto);
      const after = await manager.findOneByOrFail(Client, { id });
      // A planned reminder stores the contact it goes to.
      if (after.phone !== before.phone || after.email !== before.email) {
        for (const appointment of await this.upcoming(manager, id, now)) {
          await this.notifications.onRescheduled(manager, appointment.id, now);
        }
      }
      return toView(after);
    });
  }

  /**
   * Deletes a client, or removes their personal data when visits still need the record. The lock
   * blocks new visits of the client.
   */
  remove(user_id: string, business_id: string, id: string, now = new Date()): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      await this.lock(manager, business_id, id);
      refuseConflicts(await this.upcoming(manager, id, now));
      if (!(await manager.existsBy(Appointment, { client_id: id }))) {
        await manager.delete(Client, id);
        return;
      }
      // Messages contain the name and the phone or email.
      const visits = manager
        .createQueryBuilder()
        .subQuery()
        .select('visit.id')
        .from(Appointment, 'visit')
        .where('visit.client_id = :id')
        .getQuery();
      await manager
        .createQueryBuilder()
        .delete()
        .from(Notification)
        .where(`appointment_id IN ${visits}`, { id })
        .execute();
      await manager.update(Client, id, {
        first_name: DELETED_CLIENT_NAME,
        last_name: null,
        phone: null,
        email: null,
        notes: null,
        user_id: null,
        deleted_at: now,
      });
    });
  }

  /**
   * The client record for an online booking: the one linked to the user, otherwise an unlinked
   * one with the same phone or email (which gets linked), otherwise a new one. It is locked until
   * the end of the transaction. `null` when somebody else changed the record at this moment, or
   * created it (a unique violation): the caller then repeats the transaction.
   */
  async findOrCreateForUser(
    manager: EntityManager,
    business_id: string,
    user: User,
  ): Promise<Client | null> {
    const linked = await manager.findOne(Client, {
      where: { business_id, user_id: user.id },
      lock: { mode: 'pessimistic_write' },
    });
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
        const { affected } = await manager.update(
          Client,
          { id: match.id, user_id: IsNull(), deleted_at: IsNull() },
          { user_id: user.id },
        );
        return affected ? { ...match, user_id: user.id } : null;
      }
    }
    // A contact already used by somebody else's record stays there: it is unique per business.
    return manager.save(
      manager.create(Client, {
        business_id,
        user_id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        phone: byPhone ? null : user.phone,
        email: byEmail ? null : user.email,
      }),
    );
  }

  private async lock(manager: EntityManager, business_id: string, id: string): Promise<Client> {
    const client = await manager.findOne(Client, {
      where: { id, business_id, deleted_at: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
    if (!client) throw notFound('Client');
    return client;
  }

  private upcoming(manager: EntityManager, client_id: string, now: Date): Promise<Appointment[]> {
    return manager.find(Appointment, {
      where: { client_id, status: 'SCHEDULED', starts_at: MoreThan(now) },
      order: { starts_at: 'ASC' },
    });
  }

  /** Names the client who already has the phone or email. They are looked up after the rollback. */
  private async saving<T>(
    business_id: string,
    { phone, email }: { phone?: string | null; email?: string | null },
    save: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.dataSource.transaction(save);
    } catch (error) {
      const constraint = violatedUnique(error);
      const owner = this.dataSource.manager
        .createQueryBuilder(Client, 'client')
        .where('client.business_id = :business_id', { business_id });
      if (constraint === 'uq_clients_phone') {
        const other = await owner.andWhere('client.phone = :phone', { phone }).getOne();
        throw conflict('CLIENT_PHONE_TAKEN', 'Another client has this phone', {
          client_id: other?.id ?? null,
        });
      }
      if (constraint === 'uq_clients_email') {
        const other = await owner
          .andWhere('lower(client.email) = lower(:email)', { email })
          .getOne();
        throw conflict('CLIENT_EMAIL_TAKEN', 'Another client has this email', {
          client_id: other?.id ?? null,
        });
      }
      throw error;
    }
  }
}

const toView = (client: Client): ClientView =>
  ClientSchema.parse({ ...client, created_at: client.created_at.toISOString() });
