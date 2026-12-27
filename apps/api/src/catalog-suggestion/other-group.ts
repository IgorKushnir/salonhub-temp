import type { EntityManager } from 'typeorm';
import { ProcedureGroup } from '../database/entities';
import { otherGroup } from '../database/seed-data';

/** The group `other` of a category, active or not, for procedures without a group of their own. */
export async function findOtherGroup(
  manager: EntityManager,
  category_id: string,
): Promise<ProcedureGroup | null> {
  return manager.findOneBy(ProcedureGroup, { category_id, slug: otherGroup.slug });
}
