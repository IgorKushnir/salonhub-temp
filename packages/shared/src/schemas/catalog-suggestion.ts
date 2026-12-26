import { z } from 'zod';
import { DateTimeSchema, LocalizedNameSchema, textSchema, UuidSchema } from './common';

export const CATALOG_SUGGESTION_KINDS = ['CATEGORY', 'GROUP'] as const;
export const CatalogSuggestionKindSchema = z.enum(CATALOG_SUGGESTION_KINDS);
export type CatalogSuggestionKind = z.infer<typeof CatalogSuggestionKindSchema>;

export const CATALOG_SUGGESTION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export const CatalogSuggestionStatusSchema = z.enum(CATALOG_SUGGESTION_STATUSES);
export type CatalogSuggestionStatus = z.infer<typeof CatalogSuggestionStatusSchema>;

/** Pending suggestions one business may have at the same time. */
export const MAX_PENDING_SUGGESTIONS = 10;

const NodeSchema = z.object({ id: UuidSchema, name: LocalizedNameSchema });

/** What the business sees of its suggestion; who decided is not part of it. */
export const CatalogSuggestionSchema = z.object({
  id: UuidSchema,
  kind: CatalogSuggestionKindSchema,
  /** The category a suggested group should belong to. */
  category: NodeSchema.nullable(),
  /** One text in any language. */
  name: textSchema(120),
  comment: textSchema(500).nullable(),
  status: CatalogSuggestionStatusSchema,
  /** Why it was rejected. */
  reason: textSchema(500).nullable(),
  /** What to use after an approval, new or already existing. `group` is set for a group. */
  result: z.object({ category: NodeSchema, group: NodeSchema.nullable() }).nullable(),
  created_at: DateTimeSchema,
});
export type CatalogSuggestion = z.infer<typeof CatalogSuggestionSchema>;

const input = { kind: CatalogSuggestionKindSchema, name: textSchema(120) };

function refineParent(
  { kind, category_id }: { kind: CatalogSuggestionKind; category_id?: string },
  ctx: z.RefinementCtx,
) {
  if ((kind === 'GROUP') !== Boolean(category_id)) {
    ctx.addIssue({ code: 'custom', path: ['category_id'], message: 'Only a group has a category' });
  }
}

export const CreateCatalogSuggestionSchema = z
  .strictObject({
    ...input,
    category_id: UuidSchema.optional(),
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
    comment: z.string().trim().max(500).transform(emptyAsMissing),
  })
  .superRefine(refineParent);
export type CatalogSuggestionFormInput = z.input<typeof CatalogSuggestionFormSchema>;
export type CatalogSuggestionFormOutput = z.output<typeof CatalogSuggestionFormSchema>;
