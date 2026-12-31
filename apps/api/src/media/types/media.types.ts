import type { Media } from '../../database/entities';

export type MediaOwner = Pick<Media, 'owner_type' | 'owner_id'>;
