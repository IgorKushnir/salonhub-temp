import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from './keys';

/**
 * Keeps the loaded procedures and employees of a business right after a change of one of them. Both
 * lists load again, because each shows who performs what, and so do the visits, which show the names.
 */
export function useStaffCache<T extends { id: string }>(
  kind: 'procedures' | 'employees',
  business_id: string,
) {
  const queryClient = useQueryClient();
  const list = queryKeys[kind](business_id);
  const change = (update: (items: T[]) => T[]) =>
    queryClient.setQueryData<T[]>(list, (items) => items && update(items));
  const reload = () => {
    for (const queryKey of [queryKeys.procedures(business_id), queryKeys.employees(business_id)]) {
      void queryClient.invalidateQueries({ queryKey, exact: true });
    }
    void queryClient.invalidateQueries({ queryKey: queryKeys.appointments(business_id) });
    // An approval needs an active procedure, so what is still missing may have changed.
    if (kind === 'procedures') {
      const queryKey = queryKeys.business(business_id);
      void queryClient.invalidateQueries({ queryKey, exact: true });
      // Waiting suggestions are offered as groups, and a procedure may just have seen an answer.
      void queryClient.invalidateQueries({ queryKey: queryKeys.catalogSuggestions(business_id) });
    }
  };
  return {
    /** At once, because a form may start with everything in the list. */
    created: (created: T) => {
      change((items) => [...items, created]);
      reload();
    },
    saved: (saved: T) => {
      queryClient.setQueryData([...list, saved.id], saved);
      change((items) => items.map((item) => (item.id === saved.id ? saved : item)));
      reload();
    },
    /** Its own page may still be open, so that query is left alone: it would answer 404. */
    deleted: (id: string) => {
      change((items) => items.filter((item) => item.id !== id));
      reload();
    },
  };
}

/** A form starts with these values, so they are never taken from an earlier visit of the page. */
export const FRESH = { gcTime: 0, staleTime: 0 } as const;
