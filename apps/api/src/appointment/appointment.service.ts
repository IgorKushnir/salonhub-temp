import { Injectable } from '@nestjs/common';
import {
  addDays,
  type AppointmentStatus,
  type BusyTime,
  canTransitionAppointmentStatus,
  type ClientAppointment,
  ClientAppointmentSchema,
  instantToLocal,
  isWithinBookingWindow,
  localTimeToInstant,
  MAX_UPCOMING_ONLINE_VISITS,
  type NewVisitClient,
  type Paginated,
  snapshotAppointment,
  type StaffAppointment,
  StaffAppointmentSchema,
} from '@salonhub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import type { CreateOnlineAppointmentDto } from '../booking/dto/booking.dto';
import { BusinessRepository } from '../business/business.repository';
import { ClientRepository } from '../client/client.repository';
import { ClientService } from '../client/client.service';
import { conflict, notFound, unauthorized, unprocessable } from '../common/errors';
import { Appointment, Business, Client, Employee, User } from '../database/entities';
import { violatedUnique } from '../database/unique-violation';
import { EmployeeProcedureRepository } from '../employee/employee-procedure.repository';
import { EmployeeRepository } from '../employee/employee.repository';
import { assertCanManage, assertCanManageSchedule } from '../employee/permissions';
import type { Actor } from '../employee/types/permissions.types';
import { NotificationService } from '../notification/notification.service';
import { OtpService } from '../otp/otp.service';
import { ProcedureRepository } from '../procedure/procedure.repository';
import { AvailabilityService } from '../schedule/availability.service';
import { UserRepository } from '../user/user.repository';
import { AppointmentRepository } from './appointment.repository';
import type {
  AppointmentQueryDto,
  CalendarQueryDto,
  CreateManualAppointmentDto,
  UpdateAppointmentDto,
} from './dto/appointment.dto';
import type { Booker, VisibleVisits } from './types/appointment.types';

/** Somebody changed the record of the client while it was looked up. */
class ClientChanged extends Error {}
const ONLINE_ATTEMPTS = 3;

/**
 * Visits of a business. Every change locks in the same order, so that two changes never wait for
 * each other: the business, the visit, the employees by id, the procedure, the clients.
 */
@Injectable()
export class AppointmentService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
    private readonly notifications: NotificationService,
    private readonly clients: ClientService,
    private readonly availability: AvailabilityService,
    private readonly otp: OtpService,
    private readonly appointmentRepository: AppointmentRepository,
    private readonly businessRepository: BusinessRepository,
    private readonly clientRepository: ClientRepository,
    private readonly employeeRepository: EmployeeRepository,
    private readonly employeeProcedureRepository: EmployeeProcedureRepository,
    private readonly procedureRepository: ProcedureRepository,
    private readonly userRepository: UserRepository,
  ) {}

  public async list(
    user_id: string,
    business_id: string,
    query: AppointmentQueryDto,
    now = new Date(),
  ): Promise<Paginated<StaffAppointment>> {
    const actor = await this.access.actor(user_id, business_id);
    const { page, page_size } = query;
    const [items, total] = await this.appointmentRepository.findVisiblePage(
      this.dataSource.manager,
      visible(business_id, actor),
      query,
      now,
    );
    return { items: items.map(toView), total, page, page_size };
  }

  /** All visits that touch the local dates, with their pauses, except cancelled ones. */
  public async calendar(
    user_id: string,
    business_id: string,
    { from, to, employee_id }: CalendarQueryDto,
  ): Promise<StaffAppointment[]> {
    const { manager } = this.dataSource;
    const actor = await this.access.actor(user_id, business_id);
    const { timezone } = await this.businessRepository.getById(manager, business_id);
    const visits = await this.appointmentRepository.findCalendar(
      manager,
      visible(business_id, actor),
      {
        start: localTimeToInstant(from, '00:00', timezone),
        end: localTimeToInstant(addDays(to, 1), '00:00', timezone),
      },
      employee_id,
    );
    return visits.map(toView);
  }

  public async get(user_id: string, business_id: string, id: string): Promise<StaffAppointment> {
    const actor = await this.access.actor(user_id, business_id);
    return this.view(this.dataSource.manager, business_id, actor, id);
  }

  /** Records a visit at any free time, also in the past and outside the business hours. */
  public create(
    user_id: string,
    business_id: string,
    dto: CreateManualAppointmentDto,
    now = new Date(),
  ): Promise<StaffAppointment> {
    return this.dataSource.transaction(async (manager) => {
      const { actor, business } = await this.access.enterBooking(manager, user_id, business_id);
      const { employee_id, procedure_id } = dto;
      assertCanManageSchedule(actor, employee_id);
      // Guessing ids must not reveal clients to somebody who may not see the list.
      if (dto.client_id) assertCanManage(actor);

      const employees = await this.lockEmployees(manager, business_id, [employee_id]);
      assertActive(employees.get(employee_id));
      const starts_at = new Date(dto.starts_at);
      const snapshot = await this.snapshot(manager, business, employee_id, procedure_id, starts_at);
      const client = await this.resolveClient(manager, business_id, dto);
      const { id } = await this.appointmentRepository.create(manager, {
        ...snapshot,
        business_id,
        employee_id,
        procedure_id,
        client_id: client!.id,
        comment: dto.comment ?? null,
        source: 'MANUAL',
        created_by: user_id,
      });
      await this.notifications.onBooked(manager, id, now);
      return this.view(manager, business_id, actor, id);
    });
  }

  /**
   * Books a free time for a client. A repeated request answers with the visit that exists already.
   * Two first bookings of one person can both create their record: the later one is then repeated
   * and finds it.
   */
  public async bookOnline(
    dto: CreateOnlineAppointmentDto,
    booker: Booker,
    now = new Date(),
  ): Promise<ClientAppointment> {
    const otp_id =
      'guest' in booker
        ? await this.otp.verify(booker.guest.phone, 'BOOKING', booker.guest.code, now)
        : null;
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.dataSource.transaction((manager) =>
          this.insertOnline(manager, dto, booker, otp_id, now),
        );
      } catch (error) {
        const raced =
          error instanceof ClientChanged || violatedUnique(error)?.startsWith('uq_clients_');
        if (!raced) throw error;
        if (attempt === ONLINE_ATTEMPTS) throw clientNotAvailable();
      }
    }
  }

  /** Changes a scheduled visit. Values equal to the stored ones count as unchanged. */
  public update(
    user_id: string,
    business_id: string,
    id: string,
    dto: UpdateAppointmentDto,
    now = new Date(),
  ): Promise<StaffAppointment> {
    return this.dataSource.transaction(async (manager) => {
      const { actor, business } = await this.access.enterBooking(manager, user_id, business_id);
      const stored = await this.lock(manager, business_id, actor, id);
      const {
        employee_id = stored.employee_id,
        procedure_id = stored.procedure_id,
        starts_at: start,
      } = dto;
      const starts_at = start ? new Date(start) : stored.starts_at;
      const given = employee_id !== stored.employee_id;
      const chosen = given || procedure_id !== stored.procedure_id;
      const moved = starts_at.getTime() !== stored.starts_at.getTime();
      if (given) assertCanManageSchedule(actor, employee_id);
      if (dto.client_id && dto.client_id !== stored.client_id) assertCanManage(actor);
      if (stored.status !== 'SCHEDULED') {
        throw conflict('APPOINTMENT_FINISHED', 'A finished visit cannot be changed');
      }

      const employees = await this.lockEmployees(manager, business_id, [
        stored.employee_id,
        employee_id,
      ]);
      if (chosen || moved) assertActive(employees.get(employee_id));
      const snapshot = chosen
        ? await this.snapshot(manager, business, employee_id, procedure_id, starts_at)
        : // The price agreed at booking stays.
          snapshotAppointment(starts_at, stored, null, stored.currency);
      const before = await this.clientRepository.shareById(manager, stored.client_id);
      const client =
        dto.client_id === stored.client_id
          ? before
          : ((await this.resolveClient(manager, business_id, dto)) ?? before);
      const other = client.id !== before.id;
      if ((other || moved) && client.deleted_at) throw clientNotAvailable();

      await this.appointmentRepository.update(manager, id, {
        ...((chosen || moved) && { ...snapshot, employee_id, procedure_id }),
        client_id: client.id,
        ...(dto.comment !== undefined && { comment: dto.comment }),
      });
      if (moved || other) await this.notifications.onRescheduled(manager, id, now);
      return this.view(manager, business_id, actor, id);
    });
  }

  public updateStatus(
    user_id: string,
    business_id: string,
    id: string,
    status: AppointmentStatus,
    now = new Date(),
  ): Promise<StaffAppointment> {
    return this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enterBooking(manager, user_id, business_id);
      const stored = await this.lock(manager, business_id, actor, id);
      if (!canTransitionAppointmentStatus(stored, status, now)) {
        throw conflict('ILLEGAL_STATUS_TRANSITION', 'The visit cannot get this status', {
          status: stored.status,
        });
      }
      await this.lockEmployees(manager, business_id, [stored.employee_id]);
      // A change of the contacts plans reminders again, and must see the new status.
      await this.clientRepository.shareById(manager, stored.client_id);
      await this.appointmentRepository.update(manager, id, { status });
      if (status === 'CANCELLED') await this.notifications.onCancelled(manager, id, now);
      return this.view(manager, business_id, actor, id);
    });
  }

  /** Visits that touch the local date, with their pauses. */
  public async busyTimes(
    user_id: string,
    business_id: string,
    employee_id: string,
    date: string,
  ): Promise<BusyTime[]> {
    const { manager } = this.dataSource;
    assertCanManageSchedule(await this.access.actor(user_id, business_id), employee_id);
    const employee = await this.employeeRepository.findWithBusiness(
      manager,
      business_id,
      employee_id,
    );
    if (!employee) throw notFound('Employee');
    const midnight = (day: string) => localTimeToInstant(day, '00:00', employee.business!.timezone);
    const visits = await this.appointmentRepository.findBusy(manager, employee_id, {
      start: midnight(date),
      end: midnight(addDays(date, 1)),
    });
    return visits.map(({ id, starts_at, buffer_end_at }) => ({
      appointment_id: id,
      starts_at: starts_at.toISOString(),
      buffer_end_at: buffer_end_at.toISOString(),
    }));
  }

  private async insertOnline(
    manager: EntityManager,
    { business_id, employee_id, procedure_id, ...dto }: CreateOnlineAppointmentDto,
    booker: Booker,
    otp_id: string | null,
    now: Date,
  ): Promise<ClientAppointment> {
    if (otp_id) await this.otp.consume(manager, otp_id, now);
    // The account cannot be deleted meanwhile.
    const user =
      'user_id' in booker
        ? await this.userRepository.lockActive(manager, booker.user_id, 'for_key_share')
        : null;
    if ('user_id' in booker && !user) throw unauthorized();
    const business = await this.access.lock(manager, business_id, 'for_key_share');
    if (business.status !== 'PUBLISHED') throw notFound('Business');
    const employees = await this.lockEmployees(manager, business_id, [employee_id]);
    const employee = employees.get(employee_id);
    assertActive(employee);
    if (!employee?.bookable) throw employeeNotAvailable();
    const starts_at = new Date(dto.starts_at);
    const snapshot = await this.snapshot(
      manager,
      business,
      employee_id,
      procedure_id,
      starts_at,
      true,
    );
    const client = await this.onlineClient(manager, business_id, user, booker);

    const existing = await this.appointmentRepository.findScheduledTwin(manager, {
      business_id,
      client_id: client.id,
      employee_id,
      procedure_id,
      starts_at,
    });
    if (existing) return toClientView(existing);
    const upcoming = await this.appointmentRepository.countUpcomingOnline(
      manager,
      { business_id, client_id: client.id },
      now,
    );
    if (upcoming >= MAX_UPCOMING_ONLINE_VISITS) {
      throw conflict('BOOKING_LIMIT_REACHED', 'Too many upcoming visits in this business');
    }
    if (!(await this.isFree(manager, business, employee_id, snapshot, now))) {
      throw conflict('TIME_NOT_AVAILABLE', 'This time cannot be booked');
    }

    const { id } = await this.appointmentRepository.create(manager, {
      ...snapshot,
      business_id,
      employee_id,
      procedure_id,
      client_id: client.id,
      source: 'ONLINE',
      created_by: user?.id ?? null,
    });
    await this.notifications.onBooked(manager, id, now);
    return toClientView(await this.appointmentRepository.getById(manager, id));
  }

  /** The record of the person in this business, locked, so that their bookings are counted. */
  private async onlineClient(
    manager: EntityManager,
    business_id: string,
    user: User | null,
    booker: Booker,
  ): Promise<Client> {
    // A guest is never told whose phone it is.
    const found =
      'guest' in booker
        ? await this.findOrCreateClient(manager, business_id, booker.guest)
        : await this.clients.findOrCreateForUser(manager, business_id, user!);
    const client = found && (await this.clientRepository.lockById(manager, found.id));
    if (!client) throw new ClientChanged();
    return client;
  }

  /** Uses the rule that filled the booking page, so that the two cannot disagree. */
  private async isFree(
    manager: EntityManager,
    business: Business,
    employee_id: string,
    visit: { starts_at: Date; duration_min: number; buffer_after_min: number },
    now: Date,
  ): Promise<boolean> {
    if (!isWithinBookingWindow(visit.starts_at, business, now)) return false;
    const { date } = instantToLocal(visit.starts_at, business.timezone);
    const days = await this.availability.freeTimes(manager, {
      business,
      employee_id,
      procedure: visit,
      from: date,
      to: date,
      now,
    });
    return days.some((day) => day.starts_at.includes(visit.starts_at.toISOString()));
  }

  private async view(
    manager: EntityManager,
    business_id: string,
    actor: Actor,
    id: string,
  ): Promise<StaffAppointment> {
    const found = await this.appointmentRepository.findVisible(
      manager,
      visible(business_id, actor),
      id,
    );
    if (!found) throw notFound('Appointment');
    return toView(found);
  }

  private async lock(
    manager: EntityManager,
    business_id: string,
    actor: Actor,
    id: string,
  ): Promise<Appointment> {
    const appointment = await this.appointmentRepository.lockVisible(
      manager,
      visible(business_id, actor),
      id,
    );
    if (!appointment) throw notFound('Appointment');
    return appointment;
  }

  private async lockEmployees(manager: EntityManager, business_id: string, ids: string[]) {
    const employees = await this.employeeRepository.lockForBooking(manager, business_id, ids);
    return new Map(employees.map((employee) => [employee.id, employee]));
  }

  /** The current price and times of a procedure that the employee performs. */
  private async snapshot(
    manager: EntityManager,
    business: Business,
    employee_id: string,
    procedure_id: string,
    starts_at: Date,
    /** Booked by a client, so it must also be offered online. */
    online = false,
  ) {
    const procedure = await this.procedureRepository.lockForBooking(
      manager,
      business.id,
      procedure_id,
      { online },
    );
    if (!procedure) {
      throw unprocessable('PROCEDURE_NOT_AVAILABLE', 'The procedure is not available');
    }
    const assignment = await this.employeeProcedureRepository.findPair(
      manager,
      employee_id,
      procedure_id,
    );
    if (!assignment) {
      throw unprocessable('PROCEDURE_NOT_PERFORMED', 'The employee does not do this procedure');
    }
    return snapshotAppointment(starts_at, procedure, assignment, business.currency);
  }

  /** `null` when the request names no client. */
  private async resolveClient(
    manager: EntityManager,
    business_id: string,
    { client_id, new_client }: { client_id?: string; new_client?: NewVisitClient },
  ): Promise<Client | null> {
    if (new_client) return this.findOrCreateClient(manager, business_id, new_client);
    if (!client_id) return null;
    const client = await this.clientRepository.shareInBusiness(manager, business_id, client_id);
    if (!client) throw clientNotAvailable();
    return client;
  }

  /** A known phone selects the client who has it and changes nothing about them. */
  private async findOrCreateClient(
    manager: EntityManager,
    business_id: string,
    { phone, ...names }: NewVisitClient,
  ): Promise<Client> {
    if (!phone) return this.clientRepository.create(manager, { ...names, business_id });
    // The client found by the phone may be deleted before the lock. Then the phone is free again.
    for (let attempt = 0; attempt < 3; attempt++) {
      const client = await this.clientRepository.shareOrCreateByPhone(manager, business_id, {
        ...names,
        phone,
      });
      if (client) return client;
    }
    throw clientNotAvailable();
  }
}

/** The one place that decides whose visits a person sees. */
const visible = (business_id: string, actor: Actor): VisibleVisits => ({
  business_id,
  ...(actor.role === 'EMPLOYEE' && { employee_id: actor.employee_id }),
});

function assertActive(employee: Employee | undefined): void {
  if (!employee?.is_active) throw employeeNotAvailable();
}

const employeeNotAvailable = () =>
  unprocessable('EMPLOYEE_NOT_AVAILABLE', 'The employee is not available');

const clientNotAvailable = () =>
  unprocessable('CLIENT_NOT_AVAILABLE', 'The client is not available');

/** Contains nothing about the client, because a guest may have used a known phone. */
const toClientView = (appointment: Appointment): ClientAppointment =>
  ClientAppointmentSchema.parse(JSON.parse(JSON.stringify(appointment)));

/** Parsing leaves out everything that staff must not see here, such as the note of the client. */
function toView({
  client,
  employee,
  procedure,
  creator,
  ...appointment
}: Appointment): StaffAppointment {
  return StaffAppointmentSchema.parse({
    ...JSON.parse(JSON.stringify(appointment)),
    client: { ...client, is_deleted: client!.deleted_at !== null },
    employee,
    procedure,
    creator: creator ? { ...creator, is_deleted: creator.deleted_at !== null } : null,
  });
}
