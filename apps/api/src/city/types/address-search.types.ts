import type { GeoPoint, LocalizedName } from '@salonhub/shared';

/** What the search needs to know about the chosen city. */
export interface AddressCity {
  name: LocalizedName;
  region: LocalizedName | null;
  center: GeoPoint | null;
}
