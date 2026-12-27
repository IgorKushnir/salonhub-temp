import { z } from 'zod';
import { CatalogNodeSchema } from './catalog';
import { DateTimeSchema, textSchema, UuidSchema } from './common';

export const CATALOG_SUGGESTION_KINDS = ['CATEGORY', 'GROUP'] as const;
export const CatalogSuggestionKindSchema = z.enum(CATALOG_SUGGESTION_KINDS);
export type CatalogSuggestionKind = z.infer<typeof CatalogSuggestionKindSchema>;

export const CATALOG_SUGGESTION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export const CatalogSuggestionStatusSchema = z.enum(CATALOG_SUGGESTION_STATUSES);
export type CatalogSuggestionStatus = z.infer<typeof CatalogSuggestionStatusSchema>;

/** Pending suggestions one business may have at the same time. */
export const MAX_PENDING_SUGGESTIONS = 10;

/** What the business sees of its suggestion; who decided is not part of it. */
export const CatalogSuggestionSchema = z.object({
  id: UuidSchema,
  kind: CatalogSuggestionKindSchema,
  /** The category a suggested group should belong to. */
  category: CatalogNodeSchema.nullable(),
  /** For a suggested category: the existing one whose group `other` is used until the answer. */
  nearest_category: CatalogNodeSchema.nullable(),
  /** One text in any language. */
  name: textSchema(120),
  comment: textSchema(500).nullable(),
  status: CatalogSuggestionStatusSchema,
  /** Why it was rejected. */
  reason: textSchema(500).nullable(),
  /** What to use after an approval, new or already existing. `group` is set for a group. */
  result: z.object({ category: CatalogNodeSchema, group: CatalogNodeSchema.nullable() }).nullable(),
  created_at: DateTimeSchema,
});
export type CatalogSuggestion = z.infer<typeof CatalogSuggestionSchema>;

const input = { kind: CatalogSuggestionKindSchema, name: textSchema(120) };

function refineParent(
  suggestion: { kind: CatalogSuggestionKind; category_id?: string; nearest_category_id?: string },
  ctx: z.RefinementCtx,
) {
  const { kind, category_id, nearest_category_id } = suggestion;
  if ((kind === 'GROUP') !== Boolean(category_id)) {
    ctx.addIssue({ code: 'custom', path: ['category_id'], message: 'Only a group has a category' });
  }
  if ((kind === 'CATEGORY') !== Boolean(nearest_category_id)) {
    const message = 'Only a category has a closest category';
    ctx.addIssue({ code: 'custom', path: ['nearest_category_id'], message });
  }
}

export const CreateCatalogSuggestionSchema = z
  .strictObject({
    ...input,
    category_id: UuidSchema.optional(),
    nearest_category_id: UuidSchema.optional(),
    comment: textSchema(500).optional(),
  })
  .superRefine(refineParent);
export type CreateCatalogSuggestionInput = z.input<typeof CreateCatalogSuggestionSchema>;

const emptyAsMissing = (text: string) => text || undefined;

/** The dialog: an empty text means "not given". */
export const CatalogSuggestionFormSchema = z
  .strictObject({
    ...input,
    category_id: z.string().transform(emptyAsMissing).pipe(UuidSchema.optional()),
    nearest_category_id: z.string().transform(emptyAsMissing).pipe(UuidSchema.optional()),
    comment: z.string().trim().max(500).transform(emptyAsMissing),
  })
  .superRefine(refineParent);
export type CatalogSuggestionFormInput = z.input<typeof CatalogSuggestionFormSchema>;
export type CatalogSuggestionFormOutput = z.output<typeof CatalogSuggestionFormSchema>;
