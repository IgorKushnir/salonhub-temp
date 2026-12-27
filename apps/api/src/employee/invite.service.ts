import { Injectable } from '@nestjs/common';
import {
  type AcceptedInvite,
  type CreatedInvite,
  type InvitePreview,
  inviteExpiresAt,
} from '@salonhub/shared';
import { DataSource, type EntityManager, IsNull } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import { createToken, hashToken } from '../common/crypto/hash';
import { conflict, notFound, unprocessable } from '../common/errors';
import { Employee, EmployeeInvite } from '../database/entities';
import { violatedUnique } from '../database/unique-violation';
import { inviteStatus, toInviteView } from './invite-view';
import { endPendingInvite } from './pending-invite';
import { assertCanManage } from './permissions';

function alreadyEmployee(error: unknown): never {
  if (violatedUnique(error) === 'uq_employees_user') {
    throw conflict('ALREADY_EMPLOYEE', 'You already work in this business');
  }
  throw error;
}

@Injectable()
export class InviteService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
  ) {}

  /** The previous link stops working. Only this answer contains the token. */
  create(
    user_id: string,
    business_id: string,
    employee_id: string,
    now = new Date(),
  ): Promise<CreatedInvite> {
    return this.dataSource.transaction(async (manager) => {
      const employee = await this.enter(manager, user_id, business_id, employee_id);
      if (employee.user_id) {
        throw conflict('EMPLOYEE_HAS_ACCOUNT', 'The employee has already joined');
      }
      if (!employee.is_active) throw conflict('EMPLOYEE_INACTIVE', 'The employee is inactive');
      if (!employee.email) {
        throw unprocessable('EMPLOYEE_EMAIL_REQUIRED', 'Add an email of the employee first');
      }
      await endPendingInvite(manager, employee_id, now);
      const token = createToken();
      const invite = await manager.save(
        manager.create(EmployeeInvite, {
          employee_id,
          email: employee.email,
          token_hash: hashToken(token),
          expires_at: inviteExpiresAt(now),
        }),
      );
      return { ...toInviteView(invite, now), token };
    });
  }

  revoke(
    user_id: string,
    business_id: string,
    employee_id: string,
    now = new Date(),
  ): Promise<void> {
    return this.dataSource
      .transaction(async (manager) => {
        await this.enter(manager, user_id, business_id, employee_id);
        return endPendingInvite(manager, employee_id, now);
      })
      .then((ended) => {
        if (!ended) throw notFound('Invite');
      });
  }

  /** What the owner of a link may know before joining. */
  async preview(token: string, now = new Date()): Promise<InvitePreview> {
    const { invite, employee } = await this.find(this.dataSource.manager, token, now);
    return { business_name: employee.business!.name, role: employee.role, email: invite.email };
  }

  /**
   * Links the user to the employee. Whoever has the link may use it: people sign in with other
   * addresses than the one the business knows. A refusal leaves the invite as it was.
   */
  accept(user_id: string, token: string, now = new Date()): Promise<AcceptedInvite> {
    return this.dataSource
      .transaction(async (manager) => {
        const { employee } = await this.find(manager, token, now);
        // The same lock as for changes of the staff; the invite may have been used meanwhile.
        await this.access.lock(manager, employee.business_id);
        const { invite } = await this.find(manager, token, now);
        await manager.update(Employee, employee.id, { user_id });
        await manager.update(EmployeeInvite, invite.id, { status: 'ACCEPTED' });
        return { business_id: employee.business_id };
      })
      .catch(alreadyEmployee);
  }

  private async enter(
    manager: EntityManager,
    user_id: string,
    business_id: string,
    id: string,
  ): Promise<Employee> {
    const { actor } = await this.access.enter(manager, user_id, business_id);
    assertCanManage(actor);
    const where = { id, business_id, deleted_at: IsNull() };
    const employee = await manager.findOneBy(Employee, where);
    if (!employee) throw notFound('Employee');
    return employee;
  }

  /** An invite that can be accepted, with its employee and business. */
  private async find(manager: EntityManager, token: string, now: Date) {
    const invite = await manager.findOne(EmployeeInvite, {
      where: { token_hash: hashToken(token) },
      relations: { employee: { business: true } },
    });
    if (!invite) throw notFound('Invite');
    const employee = invite.employee!;
    if (
      inviteStatus(invite, now) !== 'PENDING' ||
      employee.user_id ||
      !employee.is_active ||
      employee.business!.deleted_at
    ) {
      throw conflict('INVITE_NOT_VALID', 'The invite is not valid any more');
    }
    return { invite, employee };
  }
}
