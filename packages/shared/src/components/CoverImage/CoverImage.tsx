'use client';

import { useCallback, useState } from 'react';

export interface CoverImageProps {
  /** `null` shows the placeholder. */
  src: string | null;
  /** Its first letter is the placeholder. */
  name: string;
  /** What the image shows. Leave it out where the name is next to the image. */
  alt?: string;
  /** `contain` shows the whole image. */
  fit?: 'cover' | 'contain';
  /** Loads at once: for an image at the top of a page. */
  eager?: boolean;
  /** Size and shape. The placeholder has the same, so neighbours stay aligned. */
  className?: string;
}

/** Image cut to its frame. Without one, or when it does not load, the first letter of a name. */
export function CoverImage({
  src,
  name,
  alt = '',
  fit = 'cover',
  eager = false,
  className = 'aspect-3/2 w-full',
}: CoverImageProps) {
  const [broken, setBroken] = useState<string | null>(null);
  // An image in the HTML of the server may have failed before React listens to its errors.
  const check = useCallback(
    (image: HTMLImageElement | null) => {
      if (image?.complete && image.naturalWidth === 0) setBroken(src);
    },
    [src],
  );

  if (src && src !== broken) {
    return (
      <img
        ref={check}
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        onError={() => setBroken(src)}
        className={`block bg-surface-muted ${fit === 'cover' ? 'object-cover' : 'object-contain'} ${className}`}
      />
    );
  }
  // By characters, not by UTF-16 units.
  const [letter = ''] = name.trim();
  return (
    <span
      {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })}
      className={`flex items-center justify-center bg-primary-100 text-title-xl font-semibold text-primary-700 ${className}`}
    >
      {letter.toLocaleUpperCase()}
    </span>
  );
}
