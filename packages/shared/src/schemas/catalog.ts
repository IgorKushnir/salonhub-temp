import { z } from 'zod';
import { LocaleSchema, LocalizedNameSchema, MAX_INT, SlugSchema, UuidSchema } from './common';

const node = {
  slug: SlugSchema,
  name: LocalizedNameSchema,
  sort: z.int().min(0).max(MAX_INT),
  is_active: z.boolean(),
};
const newNode = { ...node, sort: node.sort.default(0), is_active: node.is_active.default(true) };

export const CategorySchema = z.object({ id: UuidSchema, ...node });
export type Category = z.infer<typeof CategorySchema>;
export const CreateCategorySchema = z.strictObject(newNode);
export type CreateCategoryInput = z.input<typeof CreateCategorySchema>;
export const UpdateCategorySchema = z.strictObject(node).partial();
export type UpdateCategoryInput = z.input<typeof UpdateCategorySchema>;

export const ProcedureGroupSchema = z.object({ id: UuidSchema, category_id: UuidSchema, ...node });
export type ProcedureGroup = z.infer<typeof ProcedureGroupSchema>;
export const CreateProcedureGroupSchema = z.strictObject({ category_id: UuidSchema, ...newNode });
export type CreateProcedureGroupInput = z.input<typeof CreateProcedureGroupSchema>;
export const UpdateProcedureGroupSchema = z.strictObject(node).partial();
export type UpdateProcedureGroupInput = z.input<typeof UpdateProcedureGroupSchema>;

/** Tree read model: active nodes only, names already in the requested locale. */
const treeNode = { id: UuidSchema, slug: SlugSchema, name: z.string() };
export const CatalogTreeSchema = z.array(
  z.object({ ...treeNode, groups: z.array(z.object(treeNode)) }),
);
export type CatalogTree = z.infer<typeof CatalogTreeSchema>;

export const CatalogQuerySchema = z.strictObject({ locale: LocaleSchema.catch('en') });
export type CatalogQuery = z.infer<typeof CatalogQuerySchema>;
