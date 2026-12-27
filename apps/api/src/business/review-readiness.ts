import type { ReviewRequirement } from '@salonhub/shared';
import type { EntityManager } from 'typeorm';
import { BusinessLocation, BusinessWorkingHour, Procedure } from '../database/entities';
import { missingForReview } from './business-rules';

/** The one place that decides whether a business is complete enough for an approval. */
export async function findMissingForReview(
  manager: EntityManager,
  business_id: string,
): Promise<ReviewRequirement[]> {
  return missingForReview({
    location: await manager.existsBy(BusinessLocation, { business_id }),
    working_hours: await manager.existsBy(BusinessWorkingHour, { business_id }),
    active_procedure: await manager.existsBy(Procedure, { business_id, status: 'ACTIVE' }),
  });
}
