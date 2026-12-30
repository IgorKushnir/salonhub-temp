import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type BusinessImageQuery,
  type MediaKind,
  type PublicImage,
  SINGLETON_MEDIA_KINDS,
} from '../schemas/media';
import { useApi } from './api-provider';
import { queryKeys } from './keys';

/** Whose images: the signed-in user's own, or those of a business and what belongs to it. */
export type ImageOwner = { owner_type: 'USER' } | (BusinessImageQuery & { business_id: string });

/** Longer than for other requests, because a photo takes time on a slow connection. */
const UPLOAD_TIMEOUT_MS = 120_000;

function addressOf(owner: ImageOwner): {
  url: string;
  queryKey: readonly string[];
  fields: Record<string, string>;
} {
  if (owner.owner_type === 'USER') {
    return { url: '/users/me/media', queryKey: queryKeys.myImages, fields: {} };
  }
  const { business_id, owner_type, owner_id } = owner;
  return {
    url: `/businesses/${business_id}/media`,
    queryKey: queryKeys.businessImages(business_id, owner_type, owner_id),
    fields: { owner_type, owner_id },
  };
}

/** Changes the loaded images, and lets the profile load again, because it refers to the avatar. */
function useImageCache(owner: ImageOwner) {
  const queryClient = useQueryClient();
  const { queryKey } = addressOf(owner);
  return (change: (images: PublicImage[]) => PublicImage[]) => {
    queryClient.setQueryData<PublicImage[]>(queryKey, (images) => images && change(images));
    if (owner.owner_type === 'USER') {
      void queryClient.invalidateQueries({ queryKey: queryKeys.me, exact: true });
    }
  };
}

/** Images of every kind, in their order. */
export function useImagesQuery(owner: ImageOwner) {
  const api = useApi();
  const { url, queryKey, fields } = addressOf(owner);
  return useQuery({ queryKey, queryFn: () => api.get<PublicImage[]>(url, { params: fields }) });
}

/** Adds a photo, or replaces the logo, the cover or the avatar. */
export function useUploadImageMutation(owner: ImageOwner, kind: MediaKind) {
  const api = useApi();
  const change = useImageCache(owner);
  const { url, fields } = addressOf(owner);
  return useMutation({
    meta: { success: 'image_uploaded' },
    mutationFn: (file: File) => {
      const form = new FormData();
      // The API knows the kind of the own image.
      const all: Record<string, string> = owner.owner_type === 'USER' ? {} : { ...fields, kind };
      for (const [name, value] of Object.entries(all)) form.append(name, value);
      form.append('file', file);
      return api.post<PublicImage>(url, form, { timeout: UPLOAD_TIMEOUT_MS });
    },
    onSuccess: (image) => {
      const isSingle = (SINGLETON_MEDIA_KINDS as readonly string[]).includes(kind);
      change((images) => [...images.filter((other) => !isSingle || other.kind !== kind), image]);
    },
  });
}

export function useDeleteImageMutation(owner: ImageOwner) {
  const api = useApi();
  const change = useImageCache(owner);
  const { url } = addressOf(owner);
  return useMutation({
    meta: { success: 'image_deleted' },
    mutationFn: (id: string) => api.delete<void>(`${url}/${id}`),
    onSuccess: (_answer, id) => change((images) => images.filter((image) => image.id !== id)),
  });
}
