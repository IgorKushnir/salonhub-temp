import type { MediaKind } from '@salonhub/shared';
import sharp from 'sharp';
import { unprocessable } from '../common/errors';

const FORMATS = ['jpeg', 'png', 'webp'];
/** Against small files that unpack into huge images. */
const MAX_PIXELS = 60_000_000;
/** The longest side. */
const MAX_SIDE: Record<MediaKind, number> = { LOGO: 512, AVATAR: 512, COVER: 2048, GALLERY: 2048 };

/**
 * The image as it is stored: WebP, not larger than needed and without metadata, which can contain
 * the place where a photo was taken. The content decides what the file is, not its name or type.
 */
export async function toStoredImage(content: Buffer, kind: MediaKind): Promise<Buffer> {
  try {
    const image = sharp(content, { limitInputPixels: MAX_PIXELS });
    const { format } = await image.metadata();
    if (!FORMATS.includes(format)) throw new Error(`Format ${format}`);
    const side = MAX_SIDE[kind];
    return await image
      // The orientation is in the metadata, so it is applied before they are dropped.
      .rotate()
      .resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw unprocessable('IMAGE_NOT_SUPPORTED', 'The file is not a JPEG, PNG or WebP image');
  }
}
