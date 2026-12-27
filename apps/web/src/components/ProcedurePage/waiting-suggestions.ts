import type {
  CatalogSuggestion,
  CatalogSuggestionKind,
  CatalogTree,
  StaffProcedure,
} from '@salonhub/shared';

export interface WaitingSuggestion {
  id: string;
  kind: CatalogSuggestionKind;
  name: string;
  /** The category whose group "Other" is used until the answer. */
  parent_id: string;
}

/**
 * The suggestions a procedure can wait for, each once. Those of a category that is no longer
 * offered are left out, except for the one the procedure already waits for.
 */
export function waitingSuggestions(
  suggestions: CatalogSuggestion[],
  catalog: CatalogTree,
  procedure?: StaffProcedure,
): WaitingSuggestion[] {
  const found = new Map<string, WaitingSuggestion>();
  const own = procedure?.suggestion;
  if (own?.status === 'PENDING') {
    const { id, kind, name } = own;
    found.set(id, { id, kind, name, parent_id: procedure!.category.id });
  }
  for (const { id, kind, name, status, category, nearest_category } of suggestions) {
    const parent_id = (category ?? nearest_category)?.id;
    if (status !== 'PENDING' || found.has(id)) continue;
    if (parent_id && catalog.some((item) => item.id === parent_id)) {
      found.set(id, { id, kind, name, parent_id });
    }
  }
  return [...found.values()];
}
