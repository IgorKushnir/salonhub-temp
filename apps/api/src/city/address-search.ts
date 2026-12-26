import type { AddressQuery, AddressSuggestion, GeoPoint, LocalizedName } from '@salonhub/shared';

/** What the search needs to know about the chosen city. */
export interface AddressCity {
  name: LocalizedName;
  region: LocalizedName | null;
  center: GeoPoint | null;
}

/** Source of address suggestions. Tests replace it, and another provider means another class. */
export abstract class AddressSearch {
  /** Throws 503 `ADDRESS_SEARCH_UNAVAILABLE` when there is no answer. */
  abstract find(query: AddressQuery, city: AddressCity): Promise<AddressSuggestion[]>;
}
