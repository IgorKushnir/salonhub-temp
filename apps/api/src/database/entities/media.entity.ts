import {
  MEDIA_KINDS,
  MEDIA_OWNER_TYPES,
  type MediaKind,
  type MediaOwnerType,
  type MediaVariant,
} from '@salonhub/shared';
import { Check, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { CheckIn } from '../columns';

/** The owner is polymorphic, so it has no foreign key: MediaService verifies that it exists. */
@Entity('media')
@Index(['owner_type', 'owner_id', 'sort'])
@Index('uq_media_singleton', ['owner_type', 'owner_id', 'kind'], {
  unique: true,
  where: `"kind" <> 'GALLERY'`,
})
@CheckIn('media', 'owner_type', MEDIA_OWNER_TYPES)
@CheckIn('media', 'kind', MEDIA_KINDS)
@Check('ck_media_owner_kind', `("kind" = 'AVATAR') = ("owner_type" <> 'BUSINESS')`)
export class Media {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ type: 'text' }) owner_type!: MediaOwnerType;
  @Column({ type: 'uuid' }) owner_id!: string;
  @Column({ type: 'text' }) kind!: MediaKind;
  @Column({ type: 'text' }) storage_key!: string;
  @Column({ type: 'jsonb', default: [] }) variants!: MediaVariant[];
  @Column({ type: 'integer', default: 0 }) sort!: number;
}
