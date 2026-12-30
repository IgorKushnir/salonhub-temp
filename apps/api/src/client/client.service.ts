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
import { DataSource, type EntityManager } from 'typeorm';
import { AppointmentRepository } from '../appointment/appointment.repository';
import { BusinessAccessService } from '../business/business-access.service';
import { conflict, notFound } from '../common/errors';
import { Appointment, Client, type User } from '../database/entities';
import { violatedUnique } from '../database/unique-violation';
import { assertCanManage } from '../employee/permissions';
import { NotificationRepository } from '../notification/notification.repository';
import { NotificationService } from '../notification/notification.service';
import { refuseConflicts } from '../schedule/conflicts';
import { ClientRepository } from './client.repository';
import type { ClientQueryDto, CreateClientDto, UpdateClientDto } from './dto/client.dto';

/** The stored name of an anonymized client. The web app shows a translated text instead. */
export const DELETED_CLIENT_NAME = 'Deleted client';

@Injectable()
export class ClientService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
    private readonly notifications: NotificationService,
    private readonly clientRepository: ClientRepository,
    private readonly appointmentRepository: AppointmentRepository,
    private readonly notificationRepository: NotificationRepository,
  ) {}

  /** Clients by name, each with their latest visit that is not cancelled. */
  public async list(
    user_id: string,
    business_id: string,
    { search, page, page_size }: ClientQueryDto,
  ): Promise<Paginated<ClientListItem>> {
    assertCanManage(await this.access.actor(user_id, business_id));
    const { manager } = this.dataSource;
    const [clients, total] = await this.clientRepository.findPage(manager, business_id, {
      search,
      page,
      page_size,
    });
    const visits = await this.appointmentRepository.findLatestOfClients(
      manager,
      clients.map(({ id }) => id),
    );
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

  public async get(
    user_id: string,
    business_id: string,
    id: string,
    now = new Date(),
  ): Promise<ClientDetails> {
    assertCanManage(await this.access.actor(user_id, business_id));
    const { manager } = this.dataSource;
    const client = await this.clientRepository.findInBusiness(manager, business_id, id);
    if (!client) throw notFound('Client');
    const visits = await this.appointmentRepository.countOfClient(manager, id, now);
    return ClientDetailsSchema.parse({ ...toView(client), visits });
  }

  public create(user_id: string, business_id: string, dto: CreateClientDto): Promise<ClientView> {
    return this.saving(business_id, dto, async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      const { id } = await this.clientRepository.create(manager, { ...dto, business_id });
      return toView(await this.clientRepository.getById(manager, id));
    });
  }

  /** Saves only the given fields. The account of the person, if any, does not change. */
  public update(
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
      if (Object.keys(dto).length) await this.clientRepository.update(manager, id, dto);
      const after = await this.clientRepository.getById(manager, id);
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
  public remove(user_id: string, business_id: string, id: string, now = new Date()): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      await this.lock(manager, business_id, id);
      refuseConflicts(await this.upcoming(manager, id, now));
      if (!(await this.appointmentRepository.existsFor(manager, { client_id: id }))) {
        await this.clientRepository.remove(manager, id);
        return;
      }
      // Messages contain the name and the phone or email.
      await this.notificationRepository.removeByClient(manager, id);
      await this.clientRepository.update(manager, id, {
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
  public async findOrCreateForUser(
    manager: EntityManager,
    business_id: string,
    user: User,
  ): Promise<Client | null> {
    const linked = await this.clientRepository.lockByUser(manager, business_id, user.id);
    if (linked) return linked;

    const byPhone =
      user.phone && (await this.clientRepository.findByPhone(manager, business_id, user.phone));
    const byEmail =
      user.email && (await this.clientRepository.findByEmail(manager, business_id, user.email));
    for (const match of [byPhone, byEmail]) {
      if (match && !match.user_id) {
        const linked = await this.clientRepository.linkUser(manager, match.id, user.id);
        return linked ? { ...match, user_id: user.id } : null;
      }
    }
    // A contact already used by somebody else's record stays there: it is unique per business.
    return this.clientRepository.create(manager, {
      business_id,
      user_id: user.id,
      first_name: user.first_name,
      last_name: user.last_name,
      phone: byPhone ? null : user.phone,
      email: byEmail ? null : user.email,
    });
  }

  private async lock(manager: EntityManager, business_id: string, id: string): Promise<Client> {
    const client = await this.clientRepository.lockInBusiness(manager, business_id, id);
    if (!client) throw notFound('Client');
    return client;
  }

  private upcoming(manager: EntityManager, client_id: string, now: Date): Promise<Appointment[]> {
    return this.appointmentRepository.findUpcoming(manager, { client_id }, now);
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
      const { manager } = this.dataSource;
      if (constraint === 'uq_clients_phone') {
        const other = await this.clientRepository.findByPhone(manager, business_id, phone!);
        throw conflict('CLIENT_PHONE_TAKEN', 'Another client has this phone', {
          client_id: other?.id ?? null,
        });
      }
      if (constraint === 'uq_clients_email') {
        const other = await this.clientRepository.findByEmail(manager, business_id, email!);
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
