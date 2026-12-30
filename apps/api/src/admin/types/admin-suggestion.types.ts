import type { SuggestionDecision } from '@salonhub/shared';
import type { CatalogSuggestion } from '../../database/entities';

export type CatalogAddition = Omit<Extract<SuggestionDecision, { action: 'ADD' }>, 'action'>;

/** What the business should use, new or already existing. */
export type SuggestionResult = Pick<CatalogSuggestion, 'result_category_id' | 'result_group_id'>;
