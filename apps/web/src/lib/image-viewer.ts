'use client';

import { mediaUrl, type PublicImage } from '@salonhub/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

/** One set of images that opens in an `ImageViewer`: its state and texts. */
export function useImageViewer(images: PublicImage[], title: string) {
  const t = useTranslations('public_business');
  const tBusiness = useTranslations('business');
  const [index, setIndex] = useState<number | null>(null);
  // An image without an address cannot be opened: the placeholder has nothing to enlarge.
  const available = images.flatMap((image) => {
    const src = mediaUrl(image);
    return src ? [{ id: image.id, src }] : [];
  });
  return {
    images: available,
    open: setIndex,
    viewer: {
      images: available,
      index,
      onChange: setIndex,
      title,
      closeLabel: tBusiness('close'),
      previousLabel: t('previous_image'),
      nextLabel: t('next_image'),
      positionLabel: (position: number, total: number) => t('position', { position, total }),
    },
  };
}
