import type { MediaKind, MediaOwnerType } from '@salonhub/shared';
import type { Media } from '../../database/entities';

/** The part of a Multer file that is used. */
export interface ReceivedFile {
  buffer: Buffer;
}

export interface ImagePlace {
  owner_type: MediaOwnerType;
  owner_id: string;
  kind: MediaKind;
}

export type MediaOwner = Pick<Media, 'owner_type' | 'owner_id'>;

export interface R2Config {
  endpoint: string;
  bucket: string;
  access_key_id: string;
  secret_access_key: string;
}
