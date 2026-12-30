import { Injectable } from '@nestjs/common';
import { type EntityManager, In, IsNull } from 'typeorm';
import { Employee, EmployeeProcedure, Procedure } from '../database/entities';

/** By category, group and name, as in the catalog. */
const CATALOG_ORDER = {
  group: { category: { sort: 'ASC', slug: 'ASC' }, sort: 'ASC', slug: 'ASC' },
  name: 'ASC',
  id: 'ASC',
} as const;

const node = { id: true, name: true } as const;

@Injectable()
export class ProcedureRepository {
  findById(manager: EntityManager, id: string): Promise<Procedure | null> {
    return manager.findOneBy(Procedure, { id, deleted_at: IsNull() });
  }

  /** Also deleted ones, because history shows their names. */
  findByIds(manager: EntityManager, ids: string[]): Promise<Procedure[]> {
    return manager.findBy(Procedure, { id: In(ids) });
  }

  /** With the category, the group and the suggestion; one procedure when `id` is given. */
  findOfBusiness(
    manager: EntityManager,
    where: { business_id: string; id?: string },
  ): Promise<Procedure[]> {
    return manager.find(Procedure, {
      where: { ...where, deleted_at: IsNull() },
      relations: { group: { category: true }, suggestion: true },
      order: CATALOG_ORDER,
    });
  }

  findActive(manager: EntityManager, business_id: string): Promise<Procedure[]> {
    return manager.find(Procedure, {
      where: { business_id, status: 'ACTIVE' },
      relations: { group: { category: true } },
      order: CATALOG_ORDER,
    });
  }

  /** Only the columns that admins may see. */
  findForAdmin(manager: EntityManager, business_id: string): Promise<Procedure[]> {
    return manager.find(Procedure, {
      where: { business_id, deleted_at: IsNull() },
      relations: { group: { category: true } },
      select: {
        id: true,
        name: true,
        duration_min: true,
        price: true,
        price_type: true,
        status: true,
        online_booking: true,
        group: { ...node, sort: true, slug: true, category: { ...node, sort: true, slug: true } },
      },
      order: CATALOG_ORDER,
    });
  }

  /** An active procedure that is offered online. */
  findOnline(manager: EntityManager, business_id: string, id: string): Promise<Procedure | null> {
    return manager.findOneBy(Procedure, {
      id,
      business_id,
      status: 'ACTIVE',
      online_booking: true,
    });
  }

  /** Active, online and performed by a bookable employee. */
  findBookable(manager: EntityManager, business_id: string): Promise<Procedure[]> {
    return manager
      .createQueryBuilder(Procedure, 'procedure')
      .where('procedure.business_id = :business_id', { business_id })
      .andWhere(`procedure.status = 'ACTIVE' AND procedure.online_booking`)
      .andWhere((qb) => {
        const performers = qb
          .subQuery()
          .select('1')
          .from(EmployeeProcedure, 'assignment')
          .innerJoin(Employee, 'employee', 'employee.id = assignment.employee_id')
          .where('assignment.procedure_id = procedure.id')
          .andWhere('employee.bookable AND employee.is_active');
        return `EXISTS ${performers.getQuery()}`;
      })
      .orderBy('procedure.group_id')
      .addOrderBy('procedure.id')
      .getMany();
  }

  existsInBusiness(manager: EntityManager, business_id: string, id: string): Promise<boolean> {
    return manager.existsBy(Procedure, { id, business_id, deleted_at: IsNull() });
  }

  countInBusiness(manager: EntityManager, business_id: string, ids: string[]): Promise<number> {
    return manager.countBy(Procedure, { id: In(ids), business_id, deleted_at: IsNull() });
  }

  /** The lock also blocks new appointments of the procedure. */
  lockInBusiness(
    manager: EntityManager,
    business_id: string,
    id: string,
  ): Promise<Procedure | null> {
    return manager.findOne(Procedure, {
      where: { id, business_id, deleted_at: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
  }

  lockById(manager: EntityManager, id: string): Promise<Procedure | null> {
    return manager.findOne(Procedure, {
      where: { id, deleted_at: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
  }

  /** Every procedure of the business, deleted ones too. */
  async lockAllIds(manager: EntityManager, business_id: string): Promise<string[]> {
    const procedures = await manager.find(Procedure, {
      select: { id: true },
      where: { business_id },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });
    return procedures.map(({ id }) => id);
  }

  /** Keeps an active procedure as it is while it is booked; bookings do not wait for each other. */
  lockForBooking(
    manager: EntityManager,
    business_id: string,
    id: string,
    { online }: { online: boolean },
  ): Promise<Procedure | null> {
    return manager.findOne(Procedure, {
      where: { id, business_id, status: 'ACTIVE', ...(online && { online_booking: true }) },
      lock: { mode: 'for_key_share' },
    });
  }

  create(manager: EntityManager, values: Partial<Procedure>): Promise<Procedure> {
    return manager.save(manager.create(Procedure, values));
  }

  async update(manager: EntityManager, id: string, values: Partial<Procedure>): Promise<void> {
    await manager.update(Procedure, id, values);
  }

  /** Moves the procedures that wait for a suggestion, inactive and deleted ones too. */
  async moveFromSuggestion(
    manager: EntityManager,
    suggestion_id: string,
    group_id: string,
  ): Promise<void> {
    await manager.update(Procedure, { suggestion_id }, { group_id, suggestion_id: null });
  }

  async remove(manager: EntityManager, id: string): Promise<void> {
    await manager.delete(Procedure, id);
  }
}
