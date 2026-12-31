import type { AddressQuery, AddressSuggestion } from '@salonhub/shared';
import type { AddressCity } from './types/address-search.types';

/** Source of address suggestions. Tests replace it, and another provider means another class. */
export abstract class AddressSearch {
  /** Throws 503 `ADDRESS_SEARCH_UNAVAILABLE` when there is no answer. */
  public abstract find(query: AddressQuery, city: AddressCity): Promise<AddressSuggestion[]>;
}
