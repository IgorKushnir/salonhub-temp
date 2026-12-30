import {
  MEDIA_KINDS,
  MEDIA_OWNER_TYPES,
  type MediaKind,
  type MediaOwnerType,
  type MediaVariant,
} from '@salonhub/shared';
import { Check, Column, Entity, Exclusion, Index, PrimaryGeneratedColumn } from 'typeorm';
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
@Check(
  'ck_media_owner_kind',
  `CASE "kind" WHEN 'AVATAR' THEN "owner_type" IN ('EMPLOYEE', 'USER')
    WHEN 'GALLERY' THEN "owner_type" IN ('BUSINESS', 'PROCEDURE')
    ELSE "owner_type" = 'BUSINESS' END`,
)
// A procedure has three places for images, and each holds one. The rule can be checked at the end
// of a transaction, so that two images can change places.
@Check('ck_media_procedure_sort', `"owner_type" <> 'PROCEDURE' OR "sort" BETWEEN 0 AND 2`)
@Exclusion(
  'media_procedure_place',
  `USING gist ("owner_id" WITH =, "sort" WITH =) WHERE ("owner_type" = 'PROCEDURE')`,
  { deferrable: 'INITIALLY IMMEDIATE' },
)
export class Media {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text' })
  owner_type!: MediaOwnerType;

  @Column({ type: 'uuid' })
  owner_id!: string;

  @Column({ type: 'text' })
  kind!: MediaKind;

  @Column({ type: 'text' })
  storage_key!: string;

  @Column({ type: 'jsonb', default: [] })
  variants!: MediaVariant[];

  @Column({ type: 'integer', default: 0 })
  sort!: number;
}
