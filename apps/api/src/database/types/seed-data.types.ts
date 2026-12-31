import type { LocalizedName } from '@salonhub/shared';

export interface SeedNode {
  slug: string;
  name: LocalizedName;
}

export type SeedCategory = SeedNode & { groups: SeedNode[] };
