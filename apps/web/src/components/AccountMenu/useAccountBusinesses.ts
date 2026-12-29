import { useMyBusinessesQuery, useWorkingBusinessesQuery } from '@salonhub/shared/queries';

/** The path of a business. `AppLink` turns it into the localized address. */
export const businessPath = (id: string) => `/businesses/${id}`;

/**
 * The businesses of a signed-in user, their own first, then those where they work. Call it only for
 * one. `undefined` while they load.
 */
export function useAccountBusinesses() {
  const own = useMyBusinessesQuery();
  const working = useWorkingBusinessesQuery();
  if (own.isPending || working.isPending) return undefined;
  const all = [...(own.data?.pages.flatMap((page) => page.items) ?? []), ...(working.data ?? [])];
  return {
    items: all.map(({ id, name }) => ({ key: id, label: name, href: businessPath(id) })),
    /** There are more than the first page: the list of businesses has them all. */
    hasMore: own.hasNextPage,
  };
}
