import { z } from 'zod';
import { MAX_INT, UuidSchema } from './common';

export const MEDIA_OWNER_TYPES = ['BUSINESS', 'EMPLOYEE', 'USER', 'PROCEDURE'] as const;
export const MediaOwnerTypeSchema = z.enum(MEDIA_OWNER_TYPES);
export type MediaOwnerType = z.infer<typeof MediaOwnerTypeSchema>;

export const MEDIA_KINDS = ['LOGO', 'COVER', 'GALLERY', 'AVATAR'] as const;
export const MediaKindSchema = z.enum(MEDIA_KINDS);
export type MediaKind = z.infer<typeof MediaKindSchema>;

export const MEDIA_KIND_OWNERS: Record<MediaKind, readonly MediaOwnerType[]> = {
  LOGO: ['BUSINESS'],
  COVER: ['BUSINESS'],
  GALLERY: ['BUSINESS', 'PROCEDURE'],
  AVATAR: ['EMPLOYEE', 'USER'],
};

/** The database enforces the same number. The place of an image is its `sort`, from 0. */
export const MAX_PROCEDURE_IMAGES = 3;

/** At most one per owner: a new upload replaces the previous one. */
export const SINGLETON_MEDIA_KINDS = ['LOGO', 'COVER', 'AVATAR'] as const satisfies MediaKind[];

/** Gallery photos of a business. Checked by the API only. */
export const MAX_GALLERY_IMAGES = 30;

/** What can be uploaded. The API stores every image as WebP. */
export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export const MediaVariantSchema = z.object({
  name: z.string().min(1).max(40),
  width: z.int().positive(),
  height: z.int().positive(),
  format: z.string().min(1).max(20),
});
export type MediaVariant = z.infer<typeof MediaVariantSchema>;

const media = {
  owner_type: MediaOwnerTypeSchema,
  owner_id: UuidSchema,
  kind: MediaKindSchema,
  storage_key: z
    .string()
    .min(1)
    .max(500)
    .refine((key) => !/^([a-z][a-z\d+.-]*:)?\/\//i.test(key), 'Must be a storage key, not a URL'),
  variants: z.array(MediaVariantSchema),
  sort: z.int().min(0).max(MAX_INT),
};

function refineOwner(item: { kind: MediaKind; owner_type: MediaOwnerType }, ctx: z.RefinementCtx) {
  if (!MEDIA_KIND_OWNERS[item.kind].includes(item.owner_type)) {
    ctx.addIssue({
      code: 'custom',
      path: ['kind'],
      message: `${item.kind} is not allowed for ${item.owner_type}`,
    });
  }
}

export const MediaSchema = z.object({ id: UuidSchema, ...media }).superRefine(refineOwner);
export type Media = z.infer<typeof MediaSchema>;

/** An image as anybody may see it. */
export const PublicImageSchema = z.object({
  id: UuidSchema,
  kind: media.kind,
  storage_key: media.storage_key,
  variants: media.variants,
});
export type PublicImage = z.infer<typeof PublicImageSchema>;

export const CreateMediaSchema = z
  .strictObject({ ...media, variants: media.variants.default([]), sort: media.sort.default(0) })
  .superRefine(refineOwner);
export type CreateMediaInput = z.input<typeof CreateMediaSchema>;

const businessImageOwner = {
  owner_type: MediaOwnerTypeSchema.exclude(['USER']),
  owner_id: UuidSchema,
};

/** Whose images of a business are read. */
export const BusinessImageQuerySchema = z.strictObject(businessImageOwner);
export type BusinessImageQuery = z.infer<typeof BusinessImageQuerySchema>;

/** The fields next to the uploaded `file`. */
export const UploadBusinessImageSchema = z
  .strictObject({ ...businessImageOwner, kind: MediaKindSchema })
  .superRefine(refineOwner);
export type UploadBusinessImageInput = z.input<typeof UploadBusinessImageSchema>;

export const UpdateMediaSchema = z.strictObject({ sort: media.sort });
export type UpdateMediaInput = z.input<typeof UpdateMediaSchema>;

/** The requested variant, or `null` when the client must use the original file. */
export function findMediaVariant(item: { variants: MediaVariant[] }, name: string) {
  return item.variants.find((variant) => variant.name === name) ?? null;
}
