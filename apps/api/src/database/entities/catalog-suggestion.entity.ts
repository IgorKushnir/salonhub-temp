import {
  CATALOG_SUGGESTION_KINDS,
  CATALOG_SUGGESTION_STATUSES,
  type CatalogSuggestionKind,
  type CatalogSuggestionStatus,
} from '@salonhub/shared';
import { Check, Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { Business } from './business.entity';
import { Category } from './category.entity';
import { ProcedureGroup } from './procedure-group.entity';
import { User } from './user.entity';

@Entity('catalog_suggestions')
// One pending suggestion per business, kind, category and lower(name); an expression index, so it
// exists only in the migration. Mapped to `ALREADY_SUGGESTED`.
@Index('uq_catalog_suggestions_pending', { synchronize: false })
@CheckIn('catalog_suggestions', 'kind', CATALOG_SUGGESTION_KINDS)
@CheckIn('catalog_suggestions', 'status', CATALOG_SUGGESTION_STATUSES)
@Check('ck_catalog_suggestions_parent', `("kind" = 'GROUP') = ("category_id" IS NOT NULL)`)
@Check('ck_catalog_suggestions_nearest', `"nearest_category_id" IS NULL OR "kind" = 'CATEGORY'`)
@Check(
  'ck_catalog_suggestions_answer',
  `CASE "status"
    WHEN 'APPROVED' THEN "decided_at" IS NOT NULL
      AND ("result_category_id" IS NOT NULL) = ("kind" = 'CATEGORY')
      AND ("result_group_id" IS NOT NULL) = ("kind" = 'GROUP')
    WHEN 'REJECTED' THEN "decided_at" IS NOT NULL AND "reason" IS NOT NULL
      AND "result_category_id" IS NULL AND "result_group_id" IS NULL
    ELSE "decided_at" IS NULL AND "reason" IS NULL
      AND "result_category_id" IS NULL AND "result_group_id" IS NULL
  END`,
)
export class CatalogSuggestion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  business_id!: string;

  @BelongsTo(() => Business, 'business_id', 'CASCADE')
  business?: Business;

  @Column({ type: 'text' })
  kind!: CatalogSuggestionKind;

  /** The category a suggested group should belong to. */
  @Column({ type: 'uuid', nullable: true })
  category_id!: string | null;

  @BelongsTo(() => Category, 'category_id', 'RESTRICT')
  category?: Category | null;

  /**
   * The existing category closest to a suggested one; its group `other` is used until the answer.
   * Suggestions sent before this was asked have none.
   */
  @Column({ type: 'uuid', nullable: true })
  nearest_category_id!: string | null;

  @BelongsTo(() => Category, 'nearest_category_id', 'RESTRICT')
  nearest_category?: Category | null;

  @Column({ type: 'text' })
  name!: string;

  @Column({ type: 'text', nullable: true })
  comment!: string | null;

  @Column({ type: 'text', default: 'PENDING' })
  status!: CatalogSuggestionStatus;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;

  @Column({ type: 'uuid', nullable: true })
  result_category_id!: string | null;

  @BelongsTo(() => Category, 'result_category_id', 'RESTRICT')
  result_category?: Category | null;

  @Column({ type: 'uuid', nullable: true })
  result_group_id!: string | null;

  @BelongsTo(() => ProcedureGroup, 'result_group_id', 'RESTRICT')
  result_group?: ProcedureGroup | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  decided_at!: Date | null;

  @Column({ type: 'uuid', nullable: true })
  decided_by!: string | null;

  @BelongsTo(() => User, 'decided_by', 'SET NULL')
  admin?: User | null;
}
