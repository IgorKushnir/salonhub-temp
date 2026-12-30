import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { toStoredImage } from './image-file';

const picture = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: 'red' } });

describe('toStoredImage', () => {
  it.each(['jpeg', 'png', 'webp'] as const)(
    'turns %s into WebP of the same size',
    async (format) => {
      const stored = await toStoredImage(
        await picture(40, 20).toFormat(format).toBuffer(),
        'COVER',
      );
      expect(await sharp(stored).metadata()).toMatchObject({
        format: 'webp',
        width: 40,
        height: 20,
      });
    },
  );

  it('makes large images smaller, an avatar more than a photo', async () => {
    const large = await picture(3000, 1500).jpeg().toBuffer();
    const size = async (kind: 'GALLERY' | 'AVATAR') => {
      const { width, height } = await sharp(await toStoredImage(large, kind)).metadata();
      return [width, height];
    };
    expect(await size('GALLERY')).toEqual([2048, 1024]);
    expect(await size('AVATAR')).toEqual([512, 256]);
  });

  it('turns the photo upright and drops the metadata', async () => {
    const photo = await picture(40, 20)
      .withExif({ IFD0: { Copyright: 'Anna' } })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    const stored = await sharp(await toStoredImage(photo, 'GALLERY')).metadata();
    expect(stored).toMatchObject({ width: 20, height: 40 });
    expect(stored.exif).toBeUndefined();
  });

  it.each([
    ['text', Buffer.from('not an image')],
    ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')],
    ['nothing', Buffer.alloc(0)],
  ])('refuses %s', async (_name, content) => {
    await expect(toStoredImage(content, 'LOGO')).rejects.toMatchObject({
      status: 422,
      response: { code: 'IMAGE_NOT_SUPPORTED' },
    });
  });
});
