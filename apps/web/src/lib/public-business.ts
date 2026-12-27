import { SlugSchema } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { publicQueries } from '@salonhub/shared/queries/public';
import { notFound } from 'next/navigation';
import { load, loadFirstPage, serverApi } from './server-api';

/** Only "not found" means that there is no page. Any other failure is thrown as it is. */
async function orNotFound<T>(answer: Promise<T>): Promise<T> {
  try {
    return await answer;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

/** A public business by its current or an earlier address. */
export async function loadBusiness(slug: string) {
  if (!SlugSchema.safeParse(slug).success) notFound();
  return orNotFound(load(publicQueries.business(serverApi, slug)));
}

export const loadReviews = (slug: string) =>
  orNotFound(loadFirstPage(publicQueries.reviews(serverApi, slug)));
