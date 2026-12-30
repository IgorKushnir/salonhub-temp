'use client';

import {
  IMAGE_MIME_TYPES,
  MAX_GALLERY_IMAGES,
  MAX_IMAGE_BYTES,
  MAX_PROCEDURE_IMAGES,
  type MediaKind,
  mediaUrl,
} from '@salonhub/shared';
import { ConfirmModal, ImageUpload, Panel } from '@salonhub/shared/components';
import {
  type ImageOwner,
  useDeleteImageMutation,
  useImagesQuery,
  useUploadImageMutation,
} from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { LoadFailed } from '@/components/LoadFailed';

const TITLES = { LOGO: 'logo', COVER: 'cover', GALLERY: 'gallery', AVATAR: 'avatar' } as const;
const SHAPES: Record<MediaKind, string> = {
  LOGO: 'size-28 rounded-lg',
  AVATAR: 'size-28 rounded-full',
  COVER: 'aspect-3/2 w-60 rounded-lg',
  GALLERY: 'aspect-3/2 w-40 rounded-lg',
};

const maxImages = (kind: MediaKind, { owner_type }: ImageOwner) => {
  if (kind !== 'GALLERY') return 1;
  return owner_type === 'PROCEDURE' ? MAX_PROCEDURE_IMAGES : MAX_GALLERY_IMAGES;
};

/** The code of the API for a file that it would refuse, so that it is not sent in vain. */
function refusal(file: File) {
  if (!(IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) return 'IMAGE_NOT_SUPPORTED';
  return file.size > MAX_IMAGE_BYTES ? 'IMAGE_TOO_LARGE' : null;
}

export interface ImagesPanelProps {
  owner: ImageOwner;
  kind: MediaKind;
  /** The name of the owner. */
  name: string;
}

/** Card where images of one kind are uploaded and deleted. Each change is saved at once. */
export function ImagesPanel({ owner, kind, name }: ImagesPanelProps) {
  const t = useTranslations('images');
  const tBusiness = useTranslations('business');
  const tErrors = useTranslations('errors');
  const query = useImagesQuery(owner);
  const upload = useUploadImageMutation(owner, kind);
  const remove = useDeleteImageMutation(owner);
  const [refused, setRefused] = useState<ReturnType<typeof refusal>>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const title = t(TITLES[kind]);
  const max = maxImages(kind, owner);
  const images = query.data?.filter((image) => image.kind === kind);

  const select = (file: File) => {
    const reason = refusal(file);
    setRefused(reason);
    if (!reason) upload.mutate(file);
  };

  return (
    <Panel title={title}>
      {images ? (
        <ImageUpload
          images={images.map((image, index) => ({
            id: image.id,
            src: mediaUrl(image),
            alt: t('item', { title, number: index + 1 }),
            removeLabel: `${title}: ${t('delete', { number: index + 1 })}`,
          }))}
          name={name}
          max={max}
          accept={IMAGE_MIME_TYPES}
          onSelect={select}
          onRemove={setRemoving}
          uploadLabel={t(
            upload.isPending ? 'uploading' : max === 1 && images.length ? 'replace' : 'add',
          )}
          hint={max === 1 ? t('hint') : t('count', { count: images.length, max })}
          error={refused ? tErrors(refused) : undefined}
          disabled={upload.isPending || remove.isPending}
          imageClassName={SHAPES[kind]}
        />
      ) : query.isError ? (
        <LoadFailed onRetry={() => void query.refetch()} />
      ) : null}
      <ConfirmModal
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() =>
          removing && remove.mutate(removing, { onSettled: () => setRemoving(null) })
        }
        title={t('delete_title')}
        description={t('delete_text')}
        confirmLabel={tBusiness('delete_confirm')}
        cancelLabel={tBusiness('cancel')}
        closeLabel={tBusiness('close')}
        destructive
        loading={remove.isPending}
      />
    </Panel>
  );
}
