'use client';

import type { PublicImage } from '@salonhub/shared';
import { Button, CoverImage, ImageViewer } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { useImageViewer } from '@/lib/image-viewer';

const VISIBLE = 3;

/** The cover and the gallery: the first three, and all of them in the larger view. */
export function BusinessPhotos({ name, photos }: { name: string; photos: PublicImage[] }) {
  const t = useTranslations('public_business');
  const { images, open, viewer } = useImageViewer(photos, name);
  const visible = images.slice(0, VISIBLE);

  return (
    <section aria-label={t('photos')}>
      {visible.length ? (
        <ul className="m-0 grid w-full list-none gap-4 p-0 sm:grid-cols-3">
          {visible.map(({ id, src }, index) => (
            <li key={id} className="relative">
              <button
                type="button"
                aria-label={t('photo', { number: index + 1 })}
                onClick={() => open(index)}
                className="block w-full cursor-pointer overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <CoverImage
                  src={src}
                  name={name}
                  eager
                  className="aspect-3/2 w-full sm:aspect-square"
                />
              </button>
              {index === VISIBLE - 1 && images.length > VISIBLE ? (
                <Button
                  variant="ghost"
                  onClick={() => open(0)}
                  className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-white whitespace-nowrap shadow-md"
                >
                  {t('all_photos', { count: images.length })}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <CoverImage src={null} name={name} className="h-48 w-full rounded-xl" />
      )}
      <ImageViewer {...viewer} />
    </section>
  );
}
